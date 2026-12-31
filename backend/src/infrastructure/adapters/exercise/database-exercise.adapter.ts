import { rejectUnknownRelation } from '../unknown-relation.js'
import type { ContentSource } from '../../../domain/model/content-source.js'
import { randomUUID } from 'crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import type {
  ExerciseRepository,
  CreateExerciseData,
  UpdateExerciseData,
  ExerciseFilters,
} from '../../../domain/ports/exercise.repository.js'
import type { Exercise } from '../../../domain/model/exercise.entity.js'
import type { SuccessCriterion } from '../../../domain/model/success-criterion.js'
import type { Category } from '../../../domain/model/category.entity.js'

type PrismaExercise = {
  id: string
  source: string
  name: string
  successCriteria: unknown
  difficulty: number
  bpm: number | null
  instructions: string | null
  manualPriority: string | null
  maintenanceFrequency: string | null
  fixedDuration: boolean
  minDurationMinutes: number | null
  maxDurationMinutes: number | null
  targetDurationMinutes: number | null
  bpmProgressionStep: number | null
  favorite: boolean
  archived: boolean
  temporaryBlockUntil: Date | null
  physicalIntensity: number
  isWarmup: boolean
  instructionsGateRecommended: boolean
  metronomePresetId: string | null
  type: string
  payload: unknown
  url: string | null
  title: string | null
  artistComposer: string | null
  section: string | null
  pieceStatusKey: string | null
  currentBpm: number | null
  targetBpm: number | null
  createdAt: Date
  updatedAt: Date
  categories: { category: { id: string; name: string; type: string } }[]
}

const include = {
  categories: { select: { category: { select: { id: true, name: true, type: true } } } },
}

type ChordRef = { chordId?: string; fingeringId?: string | null }
type ChordChangesPayload = { chords?: ChordRef[] | null; sequence?: ChordRef[] | null }

function chordChangesPayloadReferences(
  payload: unknown,
  field: 'chordId' | 'fingeringId',
  value: string,
): boolean {
  const p = payload as ChordChangesPayload
  const matches = (refs?: ChordRef[] | null) => refs?.some((ref) => ref[field] === value) ?? false
  return matches(p.chords) || matches(p.sequence)
}

export class DatabaseExerciseAdapter implements ExerciseRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Exercise | null> {
    const row = await this.prisma.exercise.findUnique({ where: { id }, include })
    return row ? this.toEntity(row) : null
  }

  async findAll(filters: ExerciseFilters = {}): Promise<ReadonlyArray<Exercise>> {
    const where: Record<string, unknown> = {}

    if (filters.archived !== undefined) {
      where['archived'] = filters.archived
    } else {
      where['archived'] = false
    }

    if (filters.favorite !== undefined) where['favorite'] = filters.favorite

    if (filters.categoryId) {
      where['categories'] = { some: { categoryId: filters.categoryId } }
    }

    const rows = await this.prisma.exercise.findMany({ where, include, orderBy: { name: 'asc' } })
    return rows.map((r) => this.toEntity(r))
  }

  async create(data: CreateExerciseData): Promise<Exercise> {
    const row = await rejectUnknownRelation(
      this.prisma.exercise.create({
        data: {
          id: data.id,
          source: data.source,
          name: data.name,
          successCriteria:
            data.successCriteria != null
              ? (data.successCriteria as unknown as Prisma.InputJsonValue)
              : Prisma.DbNull,
          difficulty: data.difficulty,
          bpm: data.bpm,
          instructions: data.instructions,
          manualPriority: data.manualPriority,
          maintenanceFrequency: data.maintenanceFrequency,
          fixedDuration: data.fixedDuration ?? false,
          minDurationMinutes: data.minDurationMinutes,
          maxDurationMinutes: data.maxDurationMinutes,
          targetDurationMinutes: data.targetDurationMinutes,
          bpmProgressionStep: data.bpmProgressionStep,
          favorite: data.favorite ?? false,
          temporaryBlockUntil: data.temporaryBlockUntil,
          physicalIntensity: data.physicalIntensity ?? 3,
          isWarmup: data.isWarmup ?? false,
          instructionsGateRecommended: data.instructionsGateRecommended ?? false,
          metronomePresetId: data.metronomePresetId,
          type: data.type ?? 'free',
          payload: (data.payload ?? {}) as Prisma.InputJsonValue,
          url: data.url,
          title: data.title,
          artistComposer: data.artistComposer,
          section: data.section,
          pieceStatusKey: data.pieceStatusKey,
          currentBpm: data.currentBpm,
          targetBpm: data.targetBpm,
          categories: {
            create: data.categoryIds.map((categoryId) => ({ categoryId })),
          },
        },
        include,
      }),
    )
    return this.toEntity(row as unknown as PrismaExercise)
  }

  async update(id: string, data: UpdateExerciseData): Promise<Exercise> {
    const updateData: Record<string, unknown> = {}
    if (data.name !== undefined) updateData['name'] = data.name
    if (data.successCriteria !== undefined)
      updateData['successCriteria'] =
        data.successCriteria != null
          ? (data.successCriteria as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull
    if (data.difficulty !== undefined) updateData['difficulty'] = data.difficulty
    if (data.bpm !== undefined) updateData['bpm'] = data.bpm
    if (data.instructions !== undefined) updateData['instructions'] = data.instructions
    if (data.manualPriority !== undefined) updateData['manualPriority'] = data.manualPriority
    if (data.maintenanceFrequency !== undefined)
      updateData['maintenanceFrequency'] = data.maintenanceFrequency
    if (data.fixedDuration !== undefined) updateData['fixedDuration'] = data.fixedDuration
    if (data.minDurationMinutes !== undefined)
      updateData['minDurationMinutes'] = data.minDurationMinutes
    if (data.maxDurationMinutes !== undefined)
      updateData['maxDurationMinutes'] = data.maxDurationMinutes
    if (data.targetDurationMinutes !== undefined)
      updateData['targetDurationMinutes'] = data.targetDurationMinutes
    if (data.bpmProgressionStep !== undefined)
      updateData['bpmProgressionStep'] = data.bpmProgressionStep
    if (data.favorite !== undefined) updateData['favorite'] = data.favorite
    if (data.temporaryBlockUntil !== undefined)
      updateData['temporaryBlockUntil'] = data.temporaryBlockUntil
    if (data.physicalIntensity !== undefined)
      updateData['physicalIntensity'] = data.physicalIntensity
    if (data.isWarmup !== undefined) updateData['isWarmup'] = data.isWarmup
    if (data.instructionsGateRecommended !== undefined)
      updateData['instructionsGateRecommended'] = data.instructionsGateRecommended
    if (data.metronomePresetId !== undefined)
      updateData['metronomePresetId'] = data.metronomePresetId
    if (data.payload !== undefined) updateData['payload'] = data.payload as Prisma.InputJsonValue
    if (data.url !== undefined) updateData['url'] = data.url
    if (data.title !== undefined) updateData['title'] = data.title
    if (data.artistComposer !== undefined) updateData['artistComposer'] = data.artistComposer
    if (data.section !== undefined) updateData['section'] = data.section
    if (data.pieceStatusKey !== undefined) updateData['pieceStatusKey'] = data.pieceStatusKey
    if (data.currentBpm !== undefined) updateData['currentBpm'] = data.currentBpm
    if (data.targetBpm !== undefined) updateData['targetBpm'] = data.targetBpm

    if (data.categoryIds !== undefined) {
      updateData['categories'] = {
        deleteMany: {},
        create: data.categoryIds.map((categoryId) => ({ categoryId })),
      }
    }

    const row = await this.prisma.exercise.update({ where: { id }, data: updateData, include })
    return this.toEntity(row as unknown as PrismaExercise)
  }

  async archive(id: string): Promise<Exercise> {
    const row = await this.prisma.exercise.update({
      where: { id },
      data: { archived: true },
      include,
    })
    return this.toEntity(row as unknown as PrismaExercise)
  }

  async duplicate(id: string): Promise<Exercise> {
    const original = await this.prisma.exercise.findUniqueOrThrow({
      where: { id },
      include,
    })
    const newId = randomUUID()
    const row = await this.prisma.exercise.create({
      data: {
        id: newId,
        name: `${original.name} (copia)`,
        successCriteria:
          original.successCriteria != null
            ? (original.successCriteria as Prisma.InputJsonValue)
            : Prisma.DbNull,
        difficulty: original.difficulty,
        bpm: original.bpm,
        instructions: original.instructions,
        manualPriority: original.manualPriority,
        maintenanceFrequency: original.maintenanceFrequency,
        fixedDuration: original.fixedDuration,
        minDurationMinutes: original.minDurationMinutes,
        maxDurationMinutes: original.maxDurationMinutes,
        targetDurationMinutes: original.targetDurationMinutes,
        bpmProgressionStep: original.bpmProgressionStep,
        favorite: false,
        physicalIntensity: original.physicalIntensity,
        isWarmup: original.isWarmup,
        instructionsGateRecommended: original.instructionsGateRecommended,
        metronomePresetId: original.metronomePresetId,
        type: original.type,
        payload: original.payload as Prisma.InputJsonValue,
        url: original.url,
        title: original.title,
        artistComposer: original.artistComposer,
        section: original.section,
        pieceStatusKey: original.pieceStatusKey,
        currentBpm: original.currentBpm,
        targetBpm: original.targetBpm,
        categories: {
          create: original.categories.map((ec) => ({ categoryId: ec.category.id })),
        },
      },
      include,
    })
    return this.toEntity(row as unknown as PrismaExercise)
  }

  async delete(id: string): Promise<void> {
    await this.prisma.exercise.delete({ where: { id } })
  }

  async hasPendingPractices(id: string): Promise<boolean> {
    const count = await this.prisma.plannedExercise.count({
      where: {
        exerciseId: id,
        state: 'pending',
        practice: { state: { in: ['pending', 'in_progress', 'paused'] } },
      },
    })
    return count > 0
  }

  async hasAnyPracticeHistory(id: string): Promise<boolean> {
    const count = await this.prisma.plannedExercise.count({ where: { exerciseId: id } })
    return count > 0
  }

  async countReferencingBlocks(id: string): Promise<number> {
    return this.prisma.block.count({ where: { exerciseId: id } })
  }

  async hasActiveChordProgressionReferencingPattern(strummingPatternId: string): Promise<boolean> {
    const count = await this.prisma.exercise.count({
      where: {
        type: 'chord_progression',
        archived: false,
        payload: {
          path: ['strummingPatternRef'],
          equals: strummingPatternId,
        },
      },
    })
    return count > 0
  }

  async hasExerciseOrVariationReferencingMetronomePreset(
    metronomePresetId: string,
  ): Promise<boolean> {
    const [exerciseCount, variationCount] = await Promise.all([
      this.prisma.exercise.count({ where: { metronomePresetId } }),
      this.prisma.variation.count({ where: { metronomePresetId } }),
    ])
    return exerciseCount > 0 || variationCount > 0
  }

  // caged stores chordId as a top-level scalar field, queryable directly;
  // chord_changes stores it inside chords[]/sequence[] (the random-draw pool
  // and the fixed sequence — either may be populated depending on
  // generationMode), which Prisma's JSON path filter can't match into, so
  // those candidates are fetched and checked in JS instead.
  async hasActiveExerciseOrVariationReferencingChord(chordId: string): Promise<boolean> {
    const [cagedExerciseCount, cagedVariationCount, chordChangesExercises, chordChangesVariations] =
      await Promise.all([
        this.prisma.exercise.count({
          where: {
            type: 'caged',
            archived: false,
            payload: { path: ['chordId'], equals: chordId },
          },
        }),
        this.prisma.variation.count({
          where: {
            archived: false,
            exercise: { type: 'caged' },
            payload: { path: ['chordId'], equals: chordId },
          },
        }),
        this.prisma.exercise.findMany({
          where: { type: { in: ['chord_changes', 'chord_progression'] }, archived: false },
          select: { payload: true },
        }),
        this.prisma.variation.findMany({
          where: {
            archived: false,
            exercise: { type: { in: ['chord_changes', 'chord_progression'] } },
          },
          select: { payload: true },
        }),
      ])
    if (cagedExerciseCount > 0 || cagedVariationCount > 0) return true
    return (
      chordChangesExercises.some((e) =>
        chordChangesPayloadReferences(e.payload, 'chordId', chordId),
      ) ||
      chordChangesVariations.some((v) =>
        chordChangesPayloadReferences(v.payload, 'chordId', chordId),
      )
    )
  }

  // ChordFingering is only referenced by chord_changes (chords[]/sequence[]
  // fingeringId) — caged resolves fingerings live by chordId + shape tag, it
  // never stores a fingeringId (see ADR-0054).
  async hasActiveExerciseOrVariationReferencingChordFingering(
    fingeringId: string,
  ): Promise<boolean> {
    const [chordChangesExercises, chordChangesVariations] = await Promise.all([
      this.prisma.exercise.findMany({
        where: { type: { in: ['chord_changes', 'chord_progression'] }, archived: false },
        select: { payload: true },
      }),
      this.prisma.variation.findMany({
        where: {
          archived: false,
          exercise: { type: { in: ['chord_changes', 'chord_progression'] } },
        },
        select: { payload: true },
      }),
    ])
    return (
      chordChangesExercises.some((e) =>
        chordChangesPayloadReferences(e.payload, 'fingeringId', fingeringId),
      ) ||
      chordChangesVariations.some((v) =>
        chordChangesPayloadReferences(v.payload, 'fingeringId', fingeringId),
      )
    )
  }

  private toEntity(row: PrismaExercise): Exercise {
    return {
      id: row.id,
      source: row.source as ContentSource,
      name: row.name,
      successCriteria: (row.successCriteria as SuccessCriterion | null) ?? null,
      difficulty: row.difficulty,
      bpm: row.bpm,
      instructions: row.instructions,
      manualPriority: row.manualPriority as Exercise['manualPriority'],
      maintenanceFrequency: row.maintenanceFrequency,
      fixedDuration: row.fixedDuration,
      minDurationMinutes: row.minDurationMinutes,
      maxDurationMinutes: row.maxDurationMinutes,
      targetDurationMinutes: row.targetDurationMinutes,
      bpmProgressionStep: row.bpmProgressionStep,
      favorite: row.favorite,
      archived: row.archived,
      temporaryBlockUntil: row.temporaryBlockUntil,
      physicalIntensity: row.physicalIntensity,
      isWarmup: row.isWarmup,
      instructionsGateRecommended: row.instructionsGateRecommended,
      metronomePresetId: row.metronomePresetId,
      type: row.type as Exercise['type'],
      payload: (row.payload as Record<string, unknown>) ?? {},
      url: row.url,
      categories: row.categories.map((ec) => ({
        ...ec.category,
        type: ec.category.type as Category['type'],
      })),
      title: row.title,
      artistComposer: row.artistComposer,
      section: row.section,
      pieceStatusKey: row.pieceStatusKey,
      currentBpm: row.currentBpm,
      targetBpm: row.targetBpm,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }
}
