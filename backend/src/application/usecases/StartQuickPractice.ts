import type { ExerciseConfigService } from '../../domain/services/exercise-config.service.js'
import type { ChordProgressionExerciseService } from '../../domain/services/chord-progression-exercise.service.js'
import { randomUUID } from 'crypto'
import type { Practice } from '../../domain/model/practice.entity.js'
import type { PracticeRepository } from '../../domain/ports/practice.repository.js'
import type { FretboardDrillRepository } from '../../domain/ports/fretboard-drill.repository.js'
import type { FileStoragePort } from '../../domain/ports/file-storage.port.js'
import type { StrummingPatternRepository } from '../../domain/ports/strumming-pattern.repository.js'
import { buildSnapshotPayload } from '../../domain/services/planned-exercise-snapshot.service.js'
import { validatePlannedExerciseDuration } from '../../domain/services/planned-exercise-duration.service.js'
import type { PlannedExerciseDurationMode } from '../../domain/model/planned-exercise-duration-mode.js'
import { validatePreStartCountdownSeconds } from '../../domain/model/template.entity.js'

/**
 * Creates a Quick Practice (ADR-0067) — a Practice for a single Exercise,
 * started immediately, with no Practice Template. Deliberately does not go
 * through StartPractice: it is exempt from the "only one Practice active at
 * a time" rule, so it must never touch that use case's exclusivity check.
 */
export class StartQuickPractice {
  constructor(
    private readonly practiceRepo: PracticeRepository,
    private readonly fretboardDrillRepo?: FretboardDrillRepository,
    private readonly storage?: FileStoragePort,
    private readonly strummingPatternRepo?: StrummingPatternRepository,
    private readonly configs?: ExerciseConfigService,
    private readonly progressions?: ChordProgressionExerciseService,
  ) {}

  async execute(
    exerciseId: string,
    plannedDurationMode: PlannedExerciseDurationMode,
    plannedDurationSeconds: number,
    preStartCountdownSeconds = 0,
  ): Promise<Practice> {
    validatePlannedExerciseDuration(plannedDurationMode, plannedDurationSeconds)
    validatePreStartCountdownSeconds(preStartCountdownSeconds)

    const exercise = await this.practiceRepo.findExerciseForPinning(exerciseId)
    if (!exercise) {
      throw Object.assign(new Error(`Exercise not found: ${exerciseId}`), { status: 404 })
    }
    if (exercise.archived) {
      throw Object.assign(new Error('Exercise is archived'), { status: 409 })
    }
    if (exercise.temporaryBlockUntil && exercise.temporaryBlockUntil >= new Date()) {
      throw Object.assign(new Error('Exercise has an active Temporary Block'), { status: 409 })
    }

    const snapshotPayload = await buildSnapshotPayload(exercise.type, exercise.payload, {
      fretboardDrillRepo: this.fretboardDrillRepo,
      storage: this.storage,
      strummingPatternRepo: this.strummingPatternRepo,
      configs: this.configs,
      progressions: this.progressions,
    })

    return this.practiceRepo.create({
      id: randomUUID(),
      templateId: null,
      type: 'normal',
      totalDurationMinutes: Math.round(plannedDurationSeconds / 60),
      state: 'in_progress',
      startedAt: new Date(),
      preStartCountdownSeconds,
      plannedExercises: [
        {
          // No Variation offered for Quick Practice (grilling session decision) —
          // always the base Exercise, unlike a pinned Block which prefers an
          // accepted Variation's own difficulty/bpm/name when present.
          exerciseId: exercise.id,
          variationId: null,
          inclusionReasonKey: 'quick_practice',
          order: 0,
          plannedDurationSeconds,
          plannedDurationMode,
          snapshotExerciseName: exercise.name,
          snapshotDifficulty: exercise.difficulty,
          snapshotBpm: exercise.bpm,
          snapshotCategoryName: exercise.categoryName ?? '',
          snapshotSuccessCriteria: exercise.successCriteria,
          snapshotVariationName: null,
          snapshotVariationBpm: null,
          snapshotVariationDifficulty: null,
          snapshotMetronomePresetId: exercise.metronomePresetId,
          snapshotVariationMetronomePresetId: null,
          snapshotPhysicalIntensity: exercise.physicalIntensity,
          snapshotIsWarmup: exercise.isWarmup,
          snapshotExerciseType: exercise.type,
          snapshotPayload,
        },
      ],
    })
  }
}
