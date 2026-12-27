import type { Practice, PlannedExercise } from '../../domain/practice'
import type { InstructionsGatePreference } from '../../domain/user-settings'

export const PRACTICE_EXECUTION_RING_CIRCUMFERENCE = 2 * Math.PI * 54

export interface PracticeExecutionDraft {
  rating: number
  actualBpm: number | null
  criteriaMet: boolean | null
  checklistResults: { text: string; met: boolean }[] | null
  execNotes: string | null
  repCount: number
  showRatingRequired: boolean
}

export class PracticeExecutionOrchestrator {
  formatTime(seconds: number): string {
    const two = (value: number) => String(value).padStart(2, '0')
    const minutes = Math.floor(seconds / 60)
    const hours = Math.floor(minutes / 60)
    const clock = `${two(minutes % 60)}:${two(seconds % 60)}`
    return hours ? `${hours}:${clock}` : clock
  }

  currentExercise(practice: Practice | null): PlannedExercise | null {
    return practice?.plannedExercises.find((pe) => pe.state === 'pending') ?? null
  }

  nextExercise(practice: Practice | null, current: PlannedExercise | null): PlannedExercise | null {
    if (!practice || !current) return null
    const currentIndex = practice.plannedExercises.indexOf(current)
    return practice.plannedExercises[currentIndex + 1] ?? null
  }

  doneCount(practice: Practice | null): number {
    return practice?.plannedExercises.filter((pe) => pe.state !== 'pending').length ?? 0
  }

  totalCount(practice: Practice | null): number {
    return practice?.plannedExercises.length ?? 0
  }

  progressPercent(practice: Practice | null): number {
    const total = this.totalCount(practice)
    if (total === 0) return 0
    return Math.round((this.doneCount(practice) / total) * 100)
  }

  pendingCount(practice: Practice | null): number {
    return practice?.plannedExercises.filter((pe) => pe.state === 'pending').length ?? 0
  }

  restRingPercent(restCountdown: number, restTotal: number): number {
    return restTotal === 0 ? 0 : (restCountdown / restTotal) * 100
  }

  ringDashOffset(percent: number): number {
    return PRACTICE_EXECUTION_RING_CIRCUMFERENCE * (1 - percent / 100)
  }

  criterionReached(current: PlannedExercise | null, repCount: number): boolean {
    const criterion = current?.snapshotSuccessCriteria
    if (!criterion?.count) return false
    return repCount >= criterion.count
  }

  // ADR-0067: an 'indefinite' PlannedExercise (Quick Practice, "sin límite")
  // never counts down and never "expires" — the countdown UI stays hidden
  // and, elsewhere, the Metrónomo is never auto-muted for time-expiry.
  exerciseCountdownSeconds(current: PlannedExercise | null, elapsedSeconds: number): number {
    if (!current || current.plannedDurationMode === 'indefinite') return 0
    return Math.max(0, current.plannedDurationSeconds - elapsedSeconds)
  }

  exerciseTimerExpired(current: PlannedExercise | null, elapsedSeconds: number): boolean {
    if (!current || current.plannedDurationMode === 'indefinite') return false
    return elapsedSeconds >= current.plannedDurationSeconds
  }

  resolveCriteriaMet(
    plannedExercise: PlannedExercise,
    draft: Pick<PracticeExecutionDraft, 'actualBpm' | 'criteriaMet' | 'repCount'>,
  ): boolean | null {
    const criterion = plannedExercise.snapshotSuccessCriteria
    if (!criterion) return null
    switch (criterion.type) {
      case 'free':
      case 'checklist':
        return draft.criteriaMet
      case 'bpm_target':
        return draft.actualBpm !== null && criterion.bpm !== undefined
          ? draft.actualBpm >= criterion.bpm
          : null
      case 'repetitions':
      case 'consecutive_repetitions':
        return this.criterionReached(plannedExercise, draft.repCount)
    }
  }

  // ADR-0068: the Exercise's own recommendation only wins when the student's
  // preference is 'respect_exercise' — 'always'/'never' override it either way.
  instructionsGateApplies(recommended: boolean, preference: InstructionsGatePreference): boolean {
    if (preference === 'always') return true
    if (preference === 'never') return false
    return recommended
  }

  emptyDraft(): PracticeExecutionDraft {
    return {
      rating: 0,
      actualBpm: null,
      criteriaMet: null,
      checklistResults: null,
      execNotes: null,
      repCount: 0,
      showRatingRequired: false,
    }
  }
}
