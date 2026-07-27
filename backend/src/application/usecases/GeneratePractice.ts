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
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'

export class GeneratePractice {
  constructor(
    private readonly templateRepo: TemplateRepository,
    private readonly practiceRepo: PracticeRepository,
    private readonly scoring: ExerciseScoringPort,
    private readonly varietyGateRecentCount = 3,
    private readonly fretboardDrillRepo?: FretboardDrillRepository,
    private readonly storage?: FileStoragePort,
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
        // Pinned block (ADR-0035): bypass the Selection Algorithm and include the
        // referenced Exercise directly. Skip (BlockWarning surfaced separately by
        // GetBlockWarnings) if it is archived or temporarily blocked.
        if (block.mode === 'pinned') {
          if (!block.exerciseId) continue
          const pinned = await this.practiceRepo.findExerciseForPinning(block.exerciseId)
          if (!pinned || pinned.archived) continue
          if (pinned.temporaryBlockUntil && pinned.temporaryBlockUntil >= now) continue

          if (pinned.physicalIntensity > 0) accumulatedLoad += pinned.physicalIntensity
          const blockDurationSeconds = this.blockDurationSeconds(
            template.totalDurationMinutes,
            block,
          )
          plannedExercises.push({
            exerciseId: pinned.id,
            variationId: pinned.acceptedVariation?.id ?? null,
            inclusionReasonKey: 'pinned',
            order: 0,
            plannedDurationSeconds: Math.max(1, blockDurationSeconds),
            snapshotExerciseName: pinned.name,
            snapshotDifficulty: pinned.acceptedVariation?.difficulty ?? pinned.difficulty,
            snapshotBpm: pinned.acceptedVariation?.bpm ?? pinned.bpm,
            snapshotCategoryName: pinned.categoryName ?? '',
            snapshotSuccessCriteria: pinned.successCriteria,
            snapshotVariationName: pinned.acceptedVariation?.name ?? null,
            snapshotVariationBpm: pinned.acceptedVariation?.bpm ?? null,
            snapshotVariationDifficulty: pinned.acceptedVariation?.difficulty ?? null,
            snapshotMetronomePresetId:
              pinned.acceptedVariation?.metronomePresetId ?? pinned.metronomePresetId,
            snapshotVariationMetronomePresetId: pinned.acceptedVariation?.metronomePresetId ?? null,
            snapshotPhysicalIntensity: pinned.physicalIntensity,
            snapshotIsWarmup: pinned.isWarmup,
            snapshotExerciseType: pinned.type,
            snapshotPayload: await this.buildSnapshotPayload(pinned.type, pinned.payload),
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
          const snapshotPayload = await this.buildSnapshotPayload(ex.type, ex.payload)

          plannedExercises.push({
            exerciseId: ex.id,
            variationId: ex.acceptedVariation?.id ?? null,
            inclusionReasonKey: result.inclusionReasonKey,
            order: 0, // resolved after full-session sort below
            plannedDurationSeconds: Math.max(
              1,
              baseExerciseSeconds + (index < remainderSeconds ? 1 : 0),
            ),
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

      const practice = await this.practiceRepo.create({
        id: randomUUID(),
        templateId,
        type: 'normal',
        totalDurationMinutes: template.totalDurationMinutes,
        regeneratedFromId: regeneratedFromId ?? null,
        snapshotTemplateName: template.name,
        plannedExercises: sorted,
      })
      practices.push(practice)
    }

    return practices
  }

  private blockDurationSeconds(
    totalDurationMinutes: number,
    block: { durationMode: string; durationPercent: number | null; durationSeconds: number | null },
  ): number {
    if (block.durationMode === 'fixed') return block.durationSeconds ?? 0
    return Math.round(totalDurationMinutes * 60 * ((block.durationPercent ?? 0) / 100))
  }

  /**
   * Builds the snapshot payload for an exercise. For `fretboard_notes` it expands
   * the FretboardDrill reference into the full inline config (functional snapshot,
   * ADR-0004). Other types (incl. `fretboard_sweep`, which loads its drill live at
   * execution) keep their payload as-is.
   */
  private async buildSnapshotPayload(
    type: string,
    payload: Record<string, unknown> | undefined,
  ): Promise<Record<string, unknown> | undefined> {
    if (
      type === 'fretboard_notes' &&
      payload &&
      typeof payload.fretboardDrillId === 'string' &&
      this.fretboardDrillRepo
    ) {
      const drill = await this.fretboardDrillRepo.findById(payload.fretboardDrillId)
      if (drill) {
        return {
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

    // guitar_pro's filePath is a raw filesystem path — never fetchable by the
    // browser directly (see exercise.routes.ts's withGuitarProUrl). The
    // Functional Snapshot needs the same computed public url, since the
    // execution component only ever sees snapshotPayload, not a live GET
    // /exercises/:id response.
    if (type === 'guitar_pro' && payload && this.storage) {
      const filePath = payload['filePath']
      if (typeof filePath === 'string' && filePath) {
        return { ...payload, url: this.storage.buildPublicUrl(filePath) }
      }
    }

    // Same reasoning as guitar_pro above, but the filePath lives one level
    // deeper on 'uploaded' Media Sources (see exercise.routes.ts's
    // withLooperUrl) — external_url/youtube already carry a directly usable
    // url, nothing to compute for those.
    if (type === 'looper' && payload && this.storage) {
      const mediaSource = payload['mediaSource'] as Record<string, unknown> | undefined
      if (mediaSource?.['origin'] === 'uploaded') {
        const filePath = mediaSource['filePath']
        if (typeof filePath === 'string' && filePath) {
          return {
            ...payload,
            mediaSource: { ...mediaSource, url: this.storage.buildPublicUrl(filePath) },
          }
        }
      }
    }

    return payload ?? undefined
  }
}
