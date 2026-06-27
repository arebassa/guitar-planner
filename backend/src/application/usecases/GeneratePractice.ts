import { randomUUID } from 'crypto'
import type { Practice } from '../../domain/model/practice.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'
import type {
  PracticeRepository,
  CreatePlannedExerciseData,
} from '../../domain/ports/practice.repository.js'
import type {
  ExerciseScoringPort,
  CandidateExercise,
} from '../../domain/ports/exercise-scoring.port.js'
import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'

export class GeneratePractice {
  constructor(
    private readonly templateRepo: TemplateRepository,
    private readonly practiceRepo: PracticeRepository,
    private readonly scoring: ExerciseScoringPort,
    private readonly varietyGateRecentCount = 3,
    private readonly fretboardDrillRepo?: FretboardDrillRepository,
  ) {}

  async execute(templateId: string, count = 1, regeneratedFromId?: string): Promise<Practice[]> {
    if (count < 1 || count > 10) {
      throw Object.assign(new Error('count must be between 1 and 10'), { status: 400 })
    }

    const template = await this.templateRepo.findById(templateId)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })

    const practices: Practice[] = []
    const now = new Date()

    for (let i = 0; i < count; i++) {
      const recentIds = new Set(
        await this.practiceRepo.getRecentlyPracticedIds(this.varietyGateRecentCount),
      )

      const plannedExercises: CreatePlannedExerciseData[] = []
      let accumulatedLoad = 0

      for (const block of template.blocks) {
        const categoryIds = block.inheritSubcategories
          ? await this.practiceRepo.getCategoryDescendantIds(block.categoryId)
          : [block.categoryId]

        const allExercises = await this.practiceRepo.findEligibleExercises(categoryIds)

        // Enforce temporary block at use-case layer (defence in depth)
        const eligible = allExercises.filter(
          (ex) => !ex.temporaryBlockUntil || ex.temporaryBlockUntil < now,
        )

        if (eligible.length === 0) continue

        const histories = await this.practiceRepo.getExerciseHistories(eligible.map((e) => e.id))

        const scored = eligible.map((ex) => {
          const history = histories.get(ex.id) ?? {
            daysSinceLastPractice: null,
            lastRating: null,
            practiceCount: 0,
            hasUnmetCriteria: false,
          }
          const candidate: CandidateExercise = {
            id: ex.id,
            name: ex.name,
            difficulty: ex.difficulty,
            bpm: ex.bpm,
            manualPriority: ex.manualPriority as CandidateExercise['manualPriority'],
            acceptedVariation: ex.acceptedVariation,
            daysSinceLastPractice: history.daysSinceLastPractice,
            lastRating: history.lastRating,
            practiceCount: history.practiceCount,
            hasUnmetCriteria: history.hasUnmetCriteria,
            isRecentlyPracticed: recentIds.has(ex.id),
            physicalIntensity: ex.physicalIntensity,
            isWarmup: ex.isWarmup,
            accumulatedLoad,
          }
          return { result: this.scoring.score(candidate), ex }
        })

        const selected = scored
          .sort((a, b) => b.result.score - a.result.score)
          .slice(0, Math.min(block.maxExercises, scored.length))

        // Update accumulated load for subsequent blocks
        for (const { ex } of selected) {
          if (ex.physicalIntensity > 0) accumulatedLoad += ex.physicalIntensity
        }

        const blockDuration = template.totalDurationMinutes * (block.durationPercent / 100)
        const exerciseDuration = Math.max(1, Math.round(blockDuration / selected.length))

        for (const { result, ex } of selected) {
          let snapshotPayload = (ex.payload as Record<string, unknown> | undefined) ?? undefined

          if (
            ex.type === 'fretboard_notes' &&
            ex.payload &&
            typeof (ex.payload as Record<string, unknown>).fretboardDrillId === 'string' &&
            this.fretboardDrillRepo
          ) {
            const drill = await this.fretboardDrillRepo.findById(
              (ex.payload as Record<string, unknown>).fretboardDrillId as string,
            )
            if (drill) {
              snapshotPayload = {
                version: 1,
                fretFrom: drill.fretFrom,
                fretTo: drill.fretTo,
                strings: drill.strings,
                allowedNotes: drill.allowedNotes,
                noteCount: drill.noteCount ?? null,
                timer: drill.timer as Record<string, unknown>,
                answerMode: drill.answerMode as Record<string, unknown>,
                onWrongAnswer: drill.onWrongAnswer,
              }
            }
          }

          plannedExercises.push({
            exerciseId: ex.id,
            variationId: ex.acceptedVariation?.id ?? null,
            inclusionReasonKey: result.inclusionReasonKey,
            order: 0, // resolved after full-session sort below
            plannedDurationMinutes: exerciseDuration,
            snapshotExerciseName: ex.name,
            snapshotDifficulty: ex.acceptedVariation?.difficulty ?? ex.difficulty,
            snapshotBpm: ex.acceptedVariation?.bpm ?? ex.bpm,
            snapshotCategoryName: block.categoryName,
            snapshotSuccessCriteria: ex.successCriteria,
            snapshotVariationName: ex.acceptedVariation?.name ?? null,
            snapshotVariationBpm: ex.acceptedVariation?.bpm ?? null,
            snapshotVariationDifficulty: ex.acceptedVariation?.difficulty ?? null,
            snapshotPhysicalIntensity: ex.physicalIntensity,
            snapshotIsWarmup: ex.isWarmup,
            snapshotExerciseType: ex.type,
            snapshotPayload,
          })
        }
      }

      // Post-selection ordering (ADR-0030, ADR-0031):
      // 1. Warmup group (isWarmup=true) sorted by descending physicalIntensity
      // 2. Main group (isWarmup=false) sorted by descending physicalIntensity
      // 3. Zero-intensity exercises last within each group
      const sortGroup = (a: CreatePlannedExerciseData, b: CreatePlannedExerciseData) => {
        const aZero = (a.snapshotPhysicalIntensity ?? 0) === 0
        const bZero = (b.snapshotPhysicalIntensity ?? 0) === 0
        if (aZero !== bZero) return aZero ? 1 : -1
        return (b.snapshotPhysicalIntensity ?? 0) - (a.snapshotPhysicalIntensity ?? 0)
      }
      const warmupGroup = plannedExercises.filter((e) => e.snapshotIsWarmup).sort(sortGroup)
      const mainGroup = plannedExercises.filter((e) => !e.snapshotIsWarmup).sort(sortGroup)
      const sorted = [...warmupGroup, ...mainGroup]
      sorted.forEach((e, idx) => {
        e.order = idx + 1
      })

      const practice = await this.practiceRepo.create({
        id: randomUUID(),
        templateId,
        type: 'normal',
        totalDurationMinutes: template.totalDurationMinutes,
        regeneratedFromId: regeneratedFromId ?? null,
        plannedExercises: sorted,
      })
      practices.push(practice)
    }

    return practices
  }
}
