import { randomUUID } from 'crypto'
import type { PrismaClient } from '@prisma/client'
import type {
  ExecutionRepository,
  ExecuteData,
  CompleteData,
} from '../../../domain/ports/execution.repository.js'
import type { Practice, PlannedExercise, Execution } from '../../../domain/model/practice.entity.js'

const practiceInclude = {
  plannedExercises: {
    orderBy: { order: 'asc' as const },
    include: {
      execution: true,
      exercise: { select: { instructions: true, instructionsGateRecommended: true } },
    },
  },
}

export class DatabaseExecutionAdapter implements ExecutionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Practice | null> {
    const row = await this.prisma.practice.findUnique({ where: { id }, include: practiceInclude })
    return row ? this.toEntity(row) : null
  }

  async findActive(): Promise<Practice | null> {
    const row = await this.prisma.practice.findFirst({
      where: { state: { in: ['in_progress', 'paused'] } },
      include: practiceInclude,
    })
    return row ? this.toEntity(row) : null
  }

  async start(id: string): Promise<Practice> {
    const row = await this.prisma.practice.update({
      where: { id },
      data: { state: 'in_progress', startedAt: new Date() },
      include: practiceInclude,
    })
    return this.toEntity(row)
  }

  async pause(id: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.practice.update({ where: { id }, data: { state: 'paused' } }),
      this.prisma.practiceTimeEvent.create({
        data: {
          id: randomUUID(),
          practiceId: id,
          type: 'manual_pause',
          state: 'started',
          startedAt: new Date(),
        },
      }),
    ])
  }

  async resume(id: string): Promise<void> {
    const now = new Date()
    const openEvent = await this.prisma.practiceTimeEvent.findFirst({
      where: { practiceId: id, type: 'manual_pause', state: 'started' },
      orderBy: { startedAt: 'desc' },
    })
    await this.prisma.$transaction([
      this.prisma.practice.update({ where: { id }, data: { state: 'in_progress' } }),
      ...(openEvent
        ? [
            this.prisma.practiceTimeEvent.update({
              where: { id: openEvent.id },
              data: { state: 'completed', endedAt: now },
            }),
          ]
        : []),
    ])
  }

  async execute(practiceId: string, pexId: string, data: ExecuteData): Promise<Practice> {
    const practice = await this.prisma.practice.findUnique({
      where: { id: practiceId },
      include: { template: { select: { restBetweenExercises: true, restDurationSeconds: true } } },
    })

    const remainingPending = await this.prisma.plannedExercise.count({
      where: { practiceId, state: 'pending', id: { not: pexId } },
    })

    const now = new Date()
    await this.prisma.$transaction([
      this.prisma.plannedExercise.update({ where: { id: pexId }, data: { state: 'performed' } }),
      this.prisma.execution.create({
        data: {
          id: randomUUID(),
          plannedExerciseId: pexId,
          rating: data.rating,
          actualBpm: data.actualBpm ?? null,
          criteriaMet: data.criteriaMet ?? null,
          notes: data.notes ?? null,
          durationSeconds: data.durationSeconds ?? null,
          checklistResults: data.checklistResults ?? undefined,
        },
      }),
      ...(practice?.template?.restBetweenExercises && remainingPending > 0
        ? [
            this.prisma.practiceTimeEvent.create({
              data: {
                id: randomUUID(),
                practiceId,
                type: 'planned_rest',
                state: 'started',
                startedAt: now,
              },
            }),
          ]
        : []),
    ])

    const row = await this.prisma.practice.findUniqueOrThrow({
      where: { id: practiceId },
      include: practiceInclude,
    })
    return this.toEntity(row)
  }

  async skip(practiceId: string, pexId: string): Promise<Practice> {
    await this.prisma.plannedExercise.update({ where: { id: pexId }, data: { state: 'skipped' } })
    const row = await this.prisma.practice.findUniqueOrThrow({
      where: { id: practiceId },
      include: practiceInclude,
    })
    return this.toEntity(row)
  }

  async complete(id: string, data?: CompleteData): Promise<Practice> {
    const pendingExercises = await this.prisma.plannedExercise.findMany({
      where: { practiceId: id, state: 'pending' },
      select: { id: true },
    })
    const hasRemaining = pendingExercises.length > 0
    const finalState = hasRemaining ? 'partially_completed' : 'completed'
    const now = new Date()

    await this.prisma.$transaction([
      ...(hasRemaining
        ? [
            this.prisma.plannedExercise.updateMany({
              where: { practiceId: id, state: 'pending' },
              data: { state: 'not_performed' },
            }),
          ]
        : []),
      this.prisma.practice.update({
        where: { id },
        data: {
          state: finalState,
          completedAt: now,
          ...(data?.overallRating !== undefined && { overallRating: data.overallRating }),
          ...(data?.notes !== undefined && { notes: data.notes }),
        },
      }),
    ])

    const row = await this.prisma.practice.findUniqueOrThrow({
      where: { id },
      include: practiceInclude,
    })
    return this.toEntity(row)
  }

  async endRest(practiceId: string, skipped = false): Promise<void> {
    const openEvent = await this.prisma.practiceTimeEvent.findFirst({
      where: { practiceId, type: 'planned_rest', state: 'started' },
      orderBy: { startedAt: 'desc' },
    })
    if (!openEvent) return
    await this.prisma.practiceTimeEvent.update({
      where: { id: openEvent.id },
      data: { state: skipped ? 'skipped' : 'completed', endedAt: new Date() },
    })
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
}
