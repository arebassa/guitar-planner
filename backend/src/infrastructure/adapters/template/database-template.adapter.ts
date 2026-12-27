import { rejectUnknownRelation } from '../unknown-relation.js'
import type { ContentSource } from '../../../domain/model/content-source.js'
import { randomUUID } from 'crypto'
import type { PrismaClient } from '@prisma/client'
import type {
  TemplateRepository,
  CreateTemplateData,
  UpdateTemplateData,
  PinnedExerciseStatus,
} from '../../../domain/ports/template.repository.js'
import type {
  PracticeTemplate,
  Block,
  BlockDurationMode,
  BlockMode,
} from '../../../domain/model/template.entity.js'

type PrismaBlock = {
  id: string
  templateId: string
  mode: string
  categoryId: string | null
  category: { name: string } | null
  exerciseId: string | null
  exercise: { name: string } | null
  variationId: string | null
  variation: { name: string } | null
  durationMode: string
  durationPercent: number | null
  durationSeconds: number | null
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
  createdAt: Date
  updatedAt: Date
}

type PrismaTemplate = {
  id: string
  source: string
  name: string
  description: string | null
  totalDurationMinutes: number
  restBetweenExercises: boolean
  restDurationSeconds: number
  longRestEveryNExercises: number | null
  longRestDurationSeconds: number | null
  preStartCountdownSeconds: number
  archived: boolean
  blocks: PrismaBlock[]
  createdAt: Date
  updatedAt: Date
}

const include = {
  blocks: {
    include: {
      category: { select: { name: true } },
      exercise: { select: { name: true } },
      variation: { select: { name: true } },
    },
    orderBy: { order: 'asc' as const },
  },
}

export class DatabaseTemplateAdapter implements TemplateRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<PracticeTemplate | null> {
    const row = await this.prisma.practiceTemplate.findUnique({ where: { id }, include })
    return row ? this.toEntity(row as PrismaTemplate) : null
  }

  async findAll(includeArchived = false): Promise<ReadonlyArray<PracticeTemplate>> {
    const rows = await this.prisma.practiceTemplate.findMany({
      where: includeArchived ? {} : { archived: false },
      include,
      orderBy: { name: 'asc' },
    })
    return rows.map((r) => this.toEntity(r as PrismaTemplate))
  }

  async create(data: CreateTemplateData): Promise<PracticeTemplate> {
    const row = await rejectUnknownRelation(
      this.prisma.practiceTemplate.create({
        data: {
          id: data.id,
          source: data.source,
          name: data.name,
          description: data.description,
          totalDurationMinutes: data.totalDurationMinutes,
          restBetweenExercises: data.restBetweenExercises,
          restDurationSeconds: data.restDurationSeconds,
          longRestEveryNExercises: data.longRestEveryNExercises,
          longRestDurationSeconds: data.longRestDurationSeconds,
          preStartCountdownSeconds: data.preStartCountdownSeconds,
          blocks: {
            create: data.blocks.map((b) => ({
              id: randomUUID(),
              mode: b.mode,
              categoryId: b.categoryId,
              exerciseId: b.exerciseId,
              variationId: b.variationId,
              durationMode: b.durationMode,
              durationPercent: b.durationPercent,
              durationSeconds: b.durationSeconds,
              minExercises: b.minExercises,
              maxExercises: b.maxExercises,
              inheritSubcategories: b.inheritSubcategories,
              order: b.order,
            })),
          },
        },
        include,
      }),
    )
    return this.toEntity(row as PrismaTemplate)
  }

  async update(id: string, data: UpdateTemplateData): Promise<PracticeTemplate> {
    const row = await this.prisma.$transaction(async (tx) => {
      if (data.blocks !== undefined) {
        await tx.block.deleteMany({ where: { templateId: id } })
      }
      return tx.practiceTemplate.update({
        where: { id },
        data: {
          ...(data.name !== undefined && { name: data.name }),
          ...('description' in data && { description: data.description }),
          ...(data.totalDurationMinutes !== undefined && {
            totalDurationMinutes: data.totalDurationMinutes,
          }),
          ...(data.restBetweenExercises !== undefined && {
            restBetweenExercises: data.restBetweenExercises,
          }),
          ...(data.restDurationSeconds !== undefined && {
            restDurationSeconds: data.restDurationSeconds,
          }),
          ...('longRestEveryNExercises' in data && {
            longRestEveryNExercises: data.longRestEveryNExercises,
          }),
          ...('longRestDurationSeconds' in data && {
            longRestDurationSeconds: data.longRestDurationSeconds,
          }),
          ...(data.preStartCountdownSeconds !== undefined && {
            preStartCountdownSeconds: data.preStartCountdownSeconds,
          }),
          ...(data.blocks !== undefined && {
            blocks: {
              create: data.blocks.map((b) => ({
                id: randomUUID(),
                mode: b.mode,
                categoryId: b.categoryId,
                exerciseId: b.exerciseId,
                variationId: b.variationId,
                durationMode: b.durationMode,
                durationPercent: b.durationPercent,
                durationSeconds: b.durationSeconds,
                minExercises: b.minExercises,
                maxExercises: b.maxExercises,
                inheritSubcategories: b.inheritSubcategories,
                order: b.order,
              })),
            },
          }),
        },
        include,
      })
    })
    return this.toEntity(row as PrismaTemplate)
  }

  async archive(id: string): Promise<PracticeTemplate> {
    const row = await this.prisma.practiceTemplate.update({
      where: { id },
      data: { archived: true },
      include,
    })
    return this.toEntity(row as PrismaTemplate)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.practiceTemplate.delete({ where: { id } })
  }

  async hasAnyPractice(id: string): Promise<boolean> {
    const count = await this.prisma.practice.count({ where: { templateId: id } })
    return count > 0
  }

  async isDefaultOptimalTemplate(id: string): Promise<boolean> {
    const count = await this.prisma.userSettings.count({
      where: { defaultOptimalTemplateId: id },
    })
    return count > 0
  }

  async countEligibleExercises(categoryId: string, includeSubcategories: boolean): Promise<number> {
    const categoryIds = includeSubcategories
      ? await this.getDescendantIds(categoryId)
      : [categoryId]
    // Same criteria as findEligibleExercises: a warning must not count an
    // Exercise that generation would leave out, nor count one twice.
    return this.prisma.exercise.count({
      where: {
        archived: false,
        OR: [{ temporaryBlockUntil: null }, { temporaryBlockUntil: { lt: new Date() } }],
        categories: { some: { categoryId: { in: categoryIds } } },
      },
    })
  }

  async getPinnedExerciseStatus(exerciseId: string): Promise<PinnedExerciseStatus | null> {
    const row = await this.prisma.exercise.findUnique({
      where: { id: exerciseId },
      select: { name: true, archived: true, temporaryBlockUntil: true },
    })
    return row
      ? { name: row.name, archived: row.archived, temporaryBlockUntil: row.temporaryBlockUntil }
      : null
  }

  private async getDescendantIds(rootId: string): Promise<string[]> {
    const all = await this.prisma.category.findMany({ select: { id: true, parentId: true } })
    const result: string[] = [rootId]
    const queue: string[] = [rootId]
    while (queue.length > 0) {
      const parentId = queue.shift()!
      const children = all.filter((c) => c.parentId === parentId)
      for (const child of children) {
        result.push(child.id)
        queue.push(child.id)
      }
    }
    return result
  }

  private toEntity(row: PrismaTemplate): PracticeTemplate {
    return {
      id: row.id,
      source: row.source as ContentSource,
      name: row.name,
      description: row.description,
      totalDurationMinutes: row.totalDurationMinutes,
      restBetweenExercises: row.restBetweenExercises,
      restDurationSeconds: row.restDurationSeconds,
      longRestEveryNExercises: row.longRestEveryNExercises,
      longRestDurationSeconds: row.longRestDurationSeconds,
      preStartCountdownSeconds: row.preStartCountdownSeconds,
      archived: row.archived,
      blocks: row.blocks.map(
        (b): Block => ({
          id: b.id,
          templateId: b.templateId,
          mode: b.mode as BlockMode,
          categoryId: b.categoryId,
          categoryName: b.category?.name ?? null,
          exerciseId: b.exerciseId,
          exerciseName: b.exercise?.name ?? null,
          variationId: b.variationId,
          variationName: b.variation?.name ?? null,
          durationMode: b.durationMode as BlockDurationMode,
          durationPercent: b.durationPercent,
          durationSeconds: b.durationSeconds,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories,
          order: b.order,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt,
        }),
      ),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
