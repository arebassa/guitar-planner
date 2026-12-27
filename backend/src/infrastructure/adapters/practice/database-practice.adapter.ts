import { activeRest, sessionTime } from '../../../domain/services/session-time.service.js'
import { randomUUID } from 'crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  PracticeRepository,
  ExerciseForScoring,
  ExerciseHistory,
  PinnedExercise,
  PinnedVariation,
  CreatePracticeData,
  UpdateScheduleData,
} from '../../../domain/ports/practice.repository.js'
import type {
  Practice,
  PlannedExercise,
  Execution,
  PracticeWithMeta,
  PracticeWithDurations,
  PaginatedResult,
} from '../../../domain/model/practice.entity.js'

const OUTDATED_DAYS = 14

const practiceInclude = {
  plannedExercises: {
    orderBy: { order: 'asc' as const },
    include: {
      execution: true,
      exercise: { select: { instructions: true, instructionsGateRecommended: true } },
    },
  },
}

const practiceHistoryInclude = {
  plannedExercises: {
    orderBy: { order: 'asc' as const },
    include: {
      execution: true,
      exercise: { select: { instructions: true, instructionsGateRecommended: true } },
    },
  },
  timeEvents: true,
}

const variationSelect = {
  id: true,
  name: true,
  difficulty: true,
  bpm: true,
  metronomePresetId: true,
  payload: true,
} as const

function toSnapshotVariation<T extends { payload: unknown }>(row: T) {
  return { ...row, payload: row.payload as Record<string, unknown> }
}

export class DatabasePracticeAdapter implements PracticeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getCategoryDescendantIds(rootId: string): Promise<string[]> {
    const all = await this.prisma.category.findMany({ select: { id: true, parentId: true } })
    const result: string[] = [rootId]
    const queue: string[] = [rootId]
    while (queue.length > 0) {
      const parentId = queue.shift()!
      for (const child of all.filter((c) => c.parentId === parentId)) {
        result.push(child.id)
        queue.push(child.id)
      }
    }
    return result
  }

  async findEligibleExercises(categoryIds: string[]): Promise<ExerciseForScoring[]> {
    const now = new Date()
    const rows = await this.prisma.exercise.findMany({
      where: {
        archived: false,
        OR: [{ temporaryBlockUntil: null }, { temporaryBlockUntil: { lt: now } }],
        categories: { some: { categoryId: { in: categoryIds } } },
      },
      include: {
        variations: {
          where: { state: 'accepted', archived: false },
          select: variationSelect,
          take: 1,
        },
      },
    })

    return rows.map((ex) => ({
      id: ex.id,
      name: ex.name,
      notes: ex.instructions,
      type: ex.type,
      payload: (ex.payload as Record<string, unknown>) ?? {},
      difficulty: ex.difficulty,
      bpm: ex.bpm,
      manualPriority: ex.manualPriority,
      temporaryBlockUntil: ex.temporaryBlockUntil,
      physicalIntensity: ex.physicalIntensity,
      isWarmup: ex.isWarmup,
      metronomePresetId: ex.metronomePresetId,
      acceptedVariation: ex.variations[0] ? toSnapshotVariation(ex.variations[0]) : null,
      successCriteria:
        (ex.successCriteria as
          | import('../../../domain/model/success-criterion.js').SuccessCriterion
          | null) ?? null,
    }))
  }

  async findExerciseForPinning(exerciseId: string): Promise<PinnedExercise | null> {
    const ex = await this.prisma.exercise.findUnique({
      where: { id: exerciseId },
      include: {
        variations: {
          where: { state: 'accepted', archived: false },
          select: variationSelect,
          take: 1,
        },
        categories: {
          include: { category: { select: { name: true } } },
          take: 1,
        },
      },
    })
    if (!ex) return null
    return {
      id: ex.id,
      name: ex.name,
      type: ex.type,
      payload: (ex.payload as Record<string, unknown>) ?? {},
      difficulty: ex.difficulty,
      bpm: ex.bpm,
      manualPriority: ex.manualPriority,
      temporaryBlockUntil: ex.temporaryBlockUntil,
      physicalIntensity: ex.physicalIntensity,
      isWarmup: ex.isWarmup,
      metronomePresetId: ex.metronomePresetId,
      acceptedVariation: ex.variations[0] ? toSnapshotVariation(ex.variations[0]) : null,
      successCriteria:
        (ex.successCriteria as
          | import('../../../domain/model/success-criterion.js').SuccessCriterion
          | null) ?? null,
      archived: ex.archived,
      categoryName: ex.categories[0]?.category.name ?? null,
    }
  }

  async findPinnedVariation(
    exerciseId: string,
    variationId: string,
  ): Promise<PinnedVariation | null> {
    const row = await this.prisma.variation.findFirst({
      where: { id: variationId, exerciseId, state: 'accepted', archived: false },
      select: variationSelect,
    })
    return row ? toSnapshotVariation(row) : null
  }

  async getExerciseHistories(exerciseIds: string[]): Promise<Map<string, ExerciseHistory>> {
    const result = new Map<string, ExerciseHistory>()

    for (const exerciseId of exerciseIds) {
      const lastPE = await this.prisma.plannedExercise.findFirst({
        where: { exerciseId },
        orderBy: { createdAt: 'desc' },
        include: { execution: { select: { rating: true, criteriaMet: true } } },
      })

      const practiceCount = await this.prisma.plannedExercise.count({ where: { exerciseId } })

      const exerciseRow = await this.prisma.exercise.findUnique({
        where: { id: exerciseId },
        select: { successCriteria: true },
      })
      const hasCriteria = exerciseRow?.successCriteria != null
      const hasUnmetCriteria = hasCriteria && lastPE?.execution?.criteriaMet === false

      const daysSinceLastPractice = lastPE
        ? Math.floor((Date.now() - lastPE.createdAt.getTime()) / 86_400_000)
        : null

      result.set(exerciseId, {
        daysSinceLastPractice,
        lastRating: lastPE?.execution?.rating ?? null,
        practiceCount,
        hasUnmetCriteria,
      })
    }

    return result
  }

  async getRecentlyPracticedIds(count: number): Promise<string[]> {
    const practices = await this.prisma.practice.findMany({
      orderBy: { createdAt: 'desc' },
      take: count,
      include: {
        plannedExercises: {
          select: { exerciseId: true },
          where: { exerciseId: { not: null } },
        },
      },
    })

    const ids = new Set<string>()
    for (const practice of practices) {
      for (const pe of practice.plannedExercises) {
        if (pe.exerciseId) ids.add(pe.exerciseId)
      }
    }
    return [...ids]
  }

  async create(data: CreatePracticeData): Promise<Practice> {
    return this.toEntity(await this.insert(data))
  }

  async createMany(data: CreatePracticeData[]): Promise<Practice[]> {
    const rows = await this.prisma.$transaction(data.map((d) => this.insert(d)))
    return rows.map((row) => this.toEntity(row))
  }

  private insert(data: CreatePracticeData) {
    return this.prisma.practice.create({
      data: {
        id: data.id,
        templateId: data.templateId,
        state: data.state ?? 'pending',
        startedAt: data.startedAt ?? null,
        type: data.type,
        totalDurationMinutes: data.totalDurationMinutes,
        regeneratedFromId: data.regeneratedFromId ?? null,
        snapshotTemplateName: data.snapshotTemplateName ?? null,
        scheduledDate: data.scheduledDate ?? null,
        label: data.label ?? null,
        preStartCountdownSeconds: data.preStartCountdownSeconds ?? 0,
        plannedExercises: {
          create: data.plannedExercises.map((pe) => ({
            id: randomUUID(),
            exerciseId: pe.exerciseId,
            variationId: pe.variationId,
            state: 'pending',
            inclusionReasonKey: pe.inclusionReasonKey,
            order: pe.order,
            plannedDurationSeconds: pe.plannedDurationSeconds,
            plannedDurationMode: pe.plannedDurationMode,
            snapshotExerciseName: pe.snapshotExerciseName,
            snapshotDifficulty: pe.snapshotDifficulty,
            snapshotBpm: pe.snapshotBpm,
            snapshotCategoryName: pe.snapshotCategoryName,
            snapshotSuccessCriteria:
              pe.snapshotSuccessCriteria != null
                ? (pe.snapshotSuccessCriteria as unknown as Prisma.InputJsonValue)
                : Prisma.DbNull,
            snapshotVariationName: pe.snapshotVariationName,
            snapshotVariationBpm: pe.snapshotVariationBpm,
            snapshotVariationDifficulty: pe.snapshotVariationDifficulty,
            snapshotExerciseType: pe.snapshotExerciseType ?? null,
            snapshotPayload:
              pe.snapshotPayload != null
                ? (pe.snapshotPayload as unknown as Prisma.InputJsonValue)
                : Prisma.DbNull,
            snapshotMetronomePresetId: pe.snapshotMetronomePresetId,
            snapshotVariationMetronomePresetId: pe.snapshotVariationMetronomePresetId,
          })),
        },
      },
      include: practiceInclude,
    })
  }

  async findPending(): Promise<PracticeWithMeta[]> {
    const cutoff = new Date(Date.now() - OUTDATED_DAYS * 86_400_000)
    const rows = await this.prisma.practice.findMany({
      where: { state: { in: ['pending', 'in_progress', 'paused'] } },
      include: practiceInclude,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((row) => ({ ...this.toEntity(row), isOutdated: row.createdAt < cutoff }))
  }

  async findByDate(date: Date): Promise<PracticeWithMeta[]> {
    const cutoff = new Date(Date.now() - OUTDATED_DAYS * 86_400_000)
    const start = new Date(date)
    start.setHours(0, 0, 0, 0)
    const end = new Date(date)
    end.setHours(23, 59, 59, 999)
    const rows = await this.prisma.practice.findMany({
      where: {
        state: { in: ['pending', 'in_progress', 'paused', 'completed', 'partially_completed'] },
        scheduledDate: { gte: start, lte: end },
      },
      include: practiceInclude,
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((row) => ({ ...this.toEntity(row), isOutdated: row.createdAt < cutoff }))
  }

  async findUnscheduled(): Promise<PracticeWithMeta[]> {
    const cutoff = new Date(Date.now() - OUTDATED_DAYS * 86_400_000)
    const rows = await this.prisma.practice.findMany({
      where: {
        state: { in: ['pending', 'in_progress', 'paused'] },
        scheduledDate: null,
      },
      include: practiceInclude,
      orderBy: { createdAt: 'desc' },
    })
    return rows.map((row) => ({ ...this.toEntity(row), isOutdated: row.createdAt < cutoff }))
  }

  async updateSchedule(id: string, data: UpdateScheduleData): Promise<Practice> {
    const row = await this.prisma.practice.update({
      where: { id },
      data: { scheduledDate: data.scheduledDate, label: data.label },
      include: practiceInclude,
    })
    return this.toEntity(row)
  }

  async getDistinctLabels(): Promise<string[]> {
    const rows = await this.prisma.practice.findMany({
      where: { label: { not: null } },
      select: { label: true },
      distinct: ['label'],
      orderBy: { label: 'asc' },
    })
    return rows.map((r) => r.label as string)
  }

  async findById(id: string): Promise<Practice | null> {
    const row = await this.prisma.practice.findUnique({
      where: { id },
      include: practiceHistoryInclude,
    })
    if (!row) return null
    return this.toEntityWithDurations(row)
  }

  async findHistory(
    page: number,
    pageSize: number,
  ): Promise<PaginatedResult<PracticeWithDurations>> {
    const where = { state: { in: ['completed', 'partially_completed'] } }
    const [total, rows] = await Promise.all([
      this.prisma.practice.count({ where }),
      this.prisma.practice.findMany({
        where,
        include: practiceHistoryInclude,
        orderBy: { completedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ])
    return {
      items: rows.map((row) => this.toEntityWithDurations(row)),
      total,
      page,
      pageSize,
    }
  }

  async discard(id: string): Promise<void> {
    await this.prisma.practice.delete({ where: { id } })
  }

  private toEntity(row: {
    id: string
    templateId: string | null
    state: string
    type: string
    totalDurationMinutes: number
    overallRating: number | null
    notes: string | null
    regeneratedFromId: string | null
    scheduledDate: Date | null
    label: string | null
    snapshotTemplateName: string | null
    preStartCountdownSeconds: number
    startedAt: Date | null
    completedAt: Date | null
    createdAt: Date
    updatedAt: Date
    plannedExercises: {
      id: string
      practiceId: string
      exerciseId: string | null
      exercise: { instructions: string | null; instructionsGateRecommended: boolean } | null
      variationId: string | null
      state: string
      inclusionReasonKey: string
      order: number
      plannedDurationSeconds: number
      plannedDurationMode: string
      snapshotExerciseName: string
      snapshotDifficulty: number
      snapshotBpm: number | null
      snapshotCategoryName: string | null
      snapshotSuccessCriteria: unknown
      snapshotVariationName: string | null
      snapshotVariationBpm: number | null
      snapshotVariationDifficulty: number | null
      snapshotExerciseType: string | null
      snapshotPayload: unknown
      snapshotMetronomePresetId: string | null
      snapshotVariationMetronomePresetId: string | null
      execution: {
        id: string
        plannedExerciseId: string
        rating: number
        actualBpm: number | null
        criteriaMet: boolean | null
        notes: string | null
        durationSeconds: number | null
        checklistResults: unknown
        createdAt: Date
        updatedAt: Date
      } | null
      createdAt: Date
      updatedAt: Date
    }[]
  }): Practice {
    return {
      id: row.id,
      templateId: row.templateId,
      state: row.state,
      type: row.type,
      totalDurationMinutes: row.totalDurationMinutes,
      overallRating: row.overallRating,
      notes: row.notes,
      regeneratedFromId: row.regeneratedFromId,
      scheduledDate: row.scheduledDate,
      label: row.label,
      snapshotTemplateName: row.snapshotTemplateName,
      preStartCountdownSeconds: row.preStartCountdownSeconds,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      plannedExercises: row.plannedExercises.map(
        (pe): PlannedExercise => ({
          id: pe.id,
          practiceId: pe.practiceId,
          exerciseId: pe.exerciseId,
          exerciseInstructions: pe.exercise?.instructions ?? null,
          exerciseInstructionsGateRecommended: pe.exercise?.instructionsGateRecommended ?? false,
          variationId: pe.variationId,
          state: pe.state,
          inclusionReasonKey: pe.inclusionReasonKey,
          order: pe.order,
          plannedDurationSeconds: pe.plannedDurationSeconds,
          plannedDurationMode: pe.plannedDurationMode,
          snapshotExerciseName: pe.snapshotExerciseName,
          snapshotDifficulty: pe.snapshotDifficulty,
          snapshotBpm: pe.snapshotBpm,
          snapshotCategoryName: pe.snapshotCategoryName,
          snapshotSuccessCriteria:
            (pe.snapshotSuccessCriteria as Record<string, unknown> | null) ?? null,
          snapshotVariationName: pe.snapshotVariationName,
          snapshotVariationBpm: pe.snapshotVariationBpm,
          snapshotVariationDifficulty: pe.snapshotVariationDifficulty,
          snapshotExerciseType: pe.snapshotExerciseType ?? null,
          snapshotPayload: (pe.snapshotPayload as Record<string, unknown> | null) ?? null,
          snapshotMetronomePresetId: pe.snapshotMetronomePresetId,
          snapshotVariationMetronomePresetId: pe.snapshotVariationMetronomePresetId,
          execution: pe.execution
            ? ({
                id: pe.execution.id,
                plannedExerciseId: pe.execution.plannedExerciseId,
                rating: pe.execution.rating,
                actualBpm: pe.execution.actualBpm,
                criteriaMet: pe.execution.criteriaMet,
                notes: pe.execution.notes,
                durationSeconds: pe.execution.durationSeconds,
                checklistResults:
                  (pe.execution.checklistResults as { text: string; met: boolean }[] | null) ??
                  null,
                createdAt: pe.execution.createdAt,
                updatedAt: pe.execution.updatedAt,
              } satisfies Execution)
            : null,
          createdAt: pe.createdAt,
          updatedAt: pe.updatedAt,
        }),
      ),
    }
  }

  async countPendingByRange(from: Date, to: Date, weekdays: number[]): Promise<number> {
    const rows = await this.prisma.practice.findMany({
      where: { state: 'pending', scheduledDate: { gte: from, lte: to } },
      select: { scheduledDate: true },
    })
    if (weekdays.length === 0) return rows.length
    const isoSet = new Set(weekdays)
    return rows.filter((r) => {
      if (!r.scheduledDate) return false
      const jsDay = r.scheduledDate.getDay()
      return isoSet.has(jsDay === 0 ? 7 : jsDay)
    }).length
  }

  async discardPendingByRange(from: Date, to: Date, weekdays: number[]): Promise<void> {
    const rows = await this.prisma.practice.findMany({
      where: { state: 'pending', scheduledDate: { gte: from, lte: to } },
      select: { id: true, scheduledDate: true },
    })
    let ids = rows.map((r) => r.id)
    if (weekdays.length > 0) {
      const isoSet = new Set(weekdays)
      ids = rows
        .filter((r) => {
          if (!r.scheduledDate) return false
          const jsDay = r.scheduledDate.getDay()
          return isoSet.has(jsDay === 0 ? 7 : jsDay)
        })
        .map((r) => r.id)
    }
    if (ids.length === 0) return
    await this.prisma.practice.deleteMany({ where: { id: { in: ids } } })
  }

  toEntityWithDurations(
    row: Parameters<typeof this.toEntity>[0] & {
      timeEvents: {
        id: string
        type: string
        state: string
        startedAt: Date
        endedAt: Date | null
        plannedSeconds: number | null
      }[]
    },
  ): PracticeWithDurations {
    const base = this.toEntity(row)

    const now = new Date()
    const events = row.timeEvents.filter((e) => e.state !== 'cancelled')
    const running = base.state === 'in_progress' || base.state === 'paused'
    // An event still open on a finished Practice ends with it, so that sessions
    // recorded before they were closed on completion read right too (ADR-0084).
    const time = sessionTime(base.startedAt, base.completedAt ?? now, events)

    return {
      ...base,
      totalSessionDuration: base.completedAt ? time.total : 0,
      plannedRestTime: time.rest,
      manualPauseTime: time.pause,
      effectivePracticeDuration: base.completedAt ? time.effective : 0,
      activeElapsedSeconds: time.total - time.pause,
      activeRest: running ? activeRest(events, now) : null,
    }
  }
}
