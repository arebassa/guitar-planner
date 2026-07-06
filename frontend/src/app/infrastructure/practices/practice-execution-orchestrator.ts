import type { Practice, PlannedExercise } from '../../domain/practice'

export const PRACTICE_EXECUTION_RING_CIRCUMFERENCE = 2 * Math.PI * 54

export interface PracticeExecutionDraft {
  rating: number
  actualBpm: number | null
  criteriaMet: boolean | null
  checklistResults: { text: string; met: boolean }[] | null
  execNotes: string | null
  repCount: number
  showRatingRequired: boolean
  fretboardCompleted: boolean
}

export class PracticeExecutionOrchestrator {
  formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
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

  criterionRingOffset(current: PlannedExercise | null, repCount: number): number {
    const goal = current?.snapshotSuccessCriteria?.count ?? 0
    if (goal === 0) return PRACTICE_EXECUTION_RING_CIRCUMFERENCE
    return PRACTICE_EXECUTION_RING_CIRCUMFERENCE * (1 - Math.min(1, repCount / goal))
  }

  exerciseCountdownSeconds(current: PlannedExercise | null, elapsedSeconds: number): number {
    return Math.max(0, (current?.plannedDurationSeconds ?? 0) - elapsedSeconds)
  }

  exerciseTimerExpired(current: PlannedExercise | null, elapsedSeconds: number): boolean {
    return elapsedSeconds >= (current?.plannedDurationSeconds ?? 0)
  }

  resolveCriteriaMet(
    plannedExercise: PlannedExercise,
    draft: Pick<PracticeExecutionDraft, 'actualBpm' | 'criteriaMet' | 'repCount'>,
  ): boolean | null {
    if (this.usesExplicitCriteria(plannedExercise)) return draft.criteriaMet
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

  emptyDraft(): PracticeExecutionDraft {
    return {
      rating: 0,
      actualBpm: null,
      criteriaMet: null,
      checklistResults: null,
      execNotes: null,
      repCount: 0,
      showRatingRequired: false,
      fretboardCompleted: false,
    }
  }

  private usesExplicitCriteria(plannedExercise: PlannedExercise): boolean {
    return (
      plannedExercise.snapshotExerciseType === 'fretboard_notes' ||
      plannedExercise.snapshotExerciseType === 'fretboard_sweep' ||
      plannedExercise.snapshotExerciseType === 'chord_changes' ||
      plannedExercise.snapshotExerciseType === 'chord_progression' ||
      plannedExercise.snapshotExerciseType === 'degree_changes' ||
      plannedExercise.snapshotExerciseType === 'sight_reading'
    )
  }
}
