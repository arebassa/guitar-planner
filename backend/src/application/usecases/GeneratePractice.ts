import type { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'
import type { ChordProgressionExerciseService } from '../../domain/services/chord-progression-exercise.service.js'
import { randomUUID } from 'crypto'
import type { Practice } from '../../domain/model/practice.entity.js'
import type { TemplateRepository } from '../../domain/ports/template.repository.js'
import type {
  PracticeRepository,
  CreatePlannedExerciseData,
  CreatePracticeData,
} from '../../domain/ports/practice.repository.js'
import type {
  ExerciseScoringPort,
  CandidateExercise,
} from '../../domain/ports/exercise-scoring.port.js'
import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'
import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'
import { buildSnapshotPayload } from '../../domain/services/planned-exercise-snapshot.service.js'
import { PLANNED_EXERCISE_DURATION_MODE } from '../../domain/model/planned-exercise-duration-mode.js'

export class GeneratePractice {
  constructor(
    private readonly templateRepo: TemplateRepository,
    private readonly practiceRepo: PracticeRepository,
    private readonly scoring: ExerciseScoringPort,
    private readonly varietyGateRecentCount = 3,
    private readonly fretboardDrillRepo?: FretboardDrillRepository,
    private readonly storage?: FileStoragePort,
    private readonly strummingPatternRepo?: StrummingPatternRepository,
    private readonly configs?: ExerciseConfigService,
    private readonly progressions?: ChordProgressionExerciseService,
  ) {}

  async execute(templateId: string, count = 1, regeneratedFromId?: string): Promise<Practice[]> {
    if (count < 1 || count > 10) {
      throw Object.assign(new Error('count must be between 1 and 10'), {
        status: 400,
      })
    }

    // Planned in full before anything is written, so a failure leaves nothing behind.
    const planned: CreatePracticeData[] = []
    for (let i = 0; i < count; i++) planned.push(await this.plan(templateId, regeneratedFromId))

    const practices: Practice[] = []
    for (const data of planned) practices.push(await this.practiceRepo.create(data))
    return practices
  }

  /** The Practice a Template would give today, not yet stored. */
  async plan(templateId: string, regeneratedFromId?: string): Promise<CreatePracticeData> {
    const template = await this.templateRepo.findById(templateId)
    if (!template) throw Object.assign(new Error('Template not found'), { status: 404 })
    const now = new Date()

    const recentIds = new Set(
      await this.practiceRepo.getRecentlyPracticedIds(this.varietyGateRecentCount),
    )

    const plannedExercises: CreatePlannedExerciseData[] = []
    let accumulatedLoad = 0

    for (const block of template.blocks) {
      // Pinned block (ADR-0035): bypass the Selection Algorithm and include the
      // referenced Exercise directly. Skip (BlockWarning surfaced separately by
      // GetBlockWarnings) if it is archived or temporarily blocked.
      if (block.mode === 'pinned') {
        if (!block.exerciseId) continue
        const pinned = await this.practiceRepo.findExerciseForPinning(block.exerciseId)
        if (!pinned || pinned.archived) continue
        if (pinned.temporaryBlockUntil && pinned.temporaryBlockUntil >= now) continue

        // ADR-0075: exactly the prescribed Variation, or the base Exercise.
        // An unusable one skips the block rather than silently substituting.
        const variation = block.variationId
          ? await this.practiceRepo.findPinnedVariation(pinned.id, block.variationId)
          : null
        if (block.variationId && !variation) continue

        if (pinned.physicalIntensity > 0) accumulatedLoad += pinned.physicalIntensity
        const blockDurationSeconds = this.blockDurationSeconds(template.totalDurationMinutes, block)
        plannedExercises.push({
          exerciseId: pinned.id,
          variationId: variation?.id ?? null,
          inclusionReasonKey: 'pinned',
          order: 0,
          plannedDurationSeconds: Math.max(1, blockDurationSeconds),
          plannedDurationMode: PLANNED_EXERCISE_DURATION_MODE.TIMED,
          snapshotExerciseName: pinned.name,
          snapshotDifficulty: variation?.difficulty ?? pinned.difficulty,
          snapshotBpm: variation?.bpm ?? pinned.bpm,
          snapshotCategoryName: pinned.categoryName ?? '',
          snapshotSuccessCriteria: pinned.successCriteria,
          snapshotVariationName: variation?.name ?? null,
          snapshotVariationBpm: variation?.bpm ?? null,
          snapshotVariationDifficulty: variation?.difficulty ?? null,
          snapshotMetronomePresetId: variation?.metronomePresetId ?? pinned.metronomePresetId,
          snapshotVariationMetronomePresetId: variation?.metronomePresetId ?? null,
          snapshotPhysicalIntensity: pinned.physicalIntensity,
          snapshotIsWarmup: pinned.isWarmup,
          snapshotExerciseType: pinned.type,
          snapshotPayload: await buildSnapshotPayload(
            pinned.type,
            pinned.payload,
            {
              fretboardDrillRepo: this.fretboardDrillRepo,
              storage: this.storage,
              strummingPatternRepo: this.strummingPatternRepo,
              configs: this.configs,
              progressions: this.progressions,
            },
            variation?.payload,
          ),
        })
        continue
      }

      if (!block.categoryId) continue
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

      const blockDurationSeconds = this.blockDurationSeconds(template.totalDurationMinutes, block)
      const baseExerciseSeconds = Math.floor(blockDurationSeconds / selected.length)
      const remainderSeconds = blockDurationSeconds % selected.length

      for (const [index, { result, ex }] of selected.entries()) {
        const snapshotPayload = await buildSnapshotPayload(
          ex.type,
          ex.payload,
          {
            fretboardDrillRepo: this.fretboardDrillRepo,
            storage: this.storage,
            strummingPatternRepo: this.strummingPatternRepo,
            configs: this.configs,
            progressions: this.progressions,
          },
          ex.acceptedVariation?.payload,
        )

        plannedExercises.push({
          exerciseId: ex.id,
          variationId: ex.acceptedVariation?.id ?? null,
          inclusionReasonKey: result.inclusionReasonKey,
          order: 0, // resolved after full-session sort below
          plannedDurationSeconds: Math.max(
            1,
            baseExerciseSeconds + (index < remainderSeconds ? 1 : 0),
          ),
          plannedDurationMode: PLANNED_EXERCISE_DURATION_MODE.TIMED,
          snapshotExerciseName: ex.name,
          snapshotDifficulty: ex.acceptedVariation?.difficulty ?? ex.difficulty,
          snapshotBpm: ex.acceptedVariation?.bpm ?? ex.bpm,
          snapshotCategoryName: block.categoryName,
          snapshotSuccessCriteria: ex.successCriteria,
          snapshotVariationName: ex.acceptedVariation?.name ?? null,
          snapshotVariationBpm: ex.acceptedVariation?.bpm ?? null,
          snapshotVariationDifficulty: ex.acceptedVariation?.difficulty ?? null,
          snapshotMetronomePresetId:
            ex.acceptedVariation?.metronomePresetId ?? ex.metronomePresetId,
          snapshotVariationMetronomePresetId: ex.acceptedVariation?.metronomePresetId ?? null,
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

    // A session with nothing to practise could be started and completed (issue #617).
    if (sorted.length === 0) {
      throw Object.assign(new Error(`Template "${template.name}" has no available exercise`), {
        status: 422,
      })
    }

    return {
      id: randomUUID(),
      templateId,
      type: 'normal',
      totalDurationMinutes: template.totalDurationMinutes,
      regeneratedFromId: regeneratedFromId ?? null,
      snapshotTemplateName: template.name,
      plannedExercises: sorted,
    }
  }

  private blockDurationSeconds(
    totalDurationMinutes: number,
    block: {
      durationMode: string
      durationPercent: number | null
      durationSeconds: number | null
    },
  ): number {
    if (block.durationMode === 'fixed') return block.durationSeconds ?? 0
    return Math.round(totalDurationMinutes * 60 * ((block.durationPercent ?? 0) / 100))
  }
}
