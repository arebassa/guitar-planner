import { PracticeExecutionOrchestrator } from './practice-execution-orchestrator'
import type { Practice, PlannedExercise } from '../../domain/practice'

const planned = (overrides: Partial<PlannedExercise> = {}): PlannedExercise => ({
  id: 'pe-1',
  practiceId: 'practice-1',
  exerciseId: 'exercise-1',
  exerciseInstructions: null,
  exerciseInstructionsGateRecommended: false,
  variationId: null,
  state: 'pending',
  inclusionReasonKey: 'manual',
  order: 1,
  plannedDurationSeconds: 120,
  plannedDurationMode: 'timed',
  snapshotExerciseName: 'Exercise',
  snapshotDifficulty: 3,
  snapshotBpm: 90,
  snapshotCategoryName: 'Technique',
  snapshotSuccessCriteria: { version: 1, type: 'free' },
  snapshotVariationName: null,
  snapshotVariationBpm: null,
  snapshotVariationDifficulty: null,
  snapshotExerciseType: 'free',
  snapshotPayload: { version: 1 },
  execution: null,
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
  ...overrides,
})

const practice = (plannedExercises: PlannedExercise[]): Practice => ({
  id: 'practice-1',
  templateId: 'template-1',
  state: 'in_progress',
  type: 'generated',
  totalDurationMinutes: 30,
  overallRating: null,
  notes: null,
  plannedExercises,
  regeneratedFromId: null,
  scheduledDate: null,
  label: null,
  snapshotTemplateName: null,
  preStartCountdownSeconds: 0,
  startedAt: '2026-07-05T10:00:00.000Z',
  completedAt: null,
  createdAt: '2026-07-05T10:00:00.000Z',
  updatedAt: '2026-07-05T10:00:00.000Z',
})

describe('PracticeExecutionOrchestrator', () => {
  const orchestrator = new PracticeExecutionOrchestrator()

  it('derives progress and current exercise from practice state', () => {
    const p = practice([
      planned({ id: 'done', state: 'done', order: 1 }),
      planned({ id: 'current', state: 'pending', order: 2 }),
      planned({ id: 'next', state: 'pending', order: 3 }),
    ])

    const current = orchestrator.currentExercise(p)

    expect(current?.id).toBe('current')
    expect(orchestrator.nextExercise(p, current)?.id).toBe('next')
    expect(orchestrator.doneCount(p)).toBe(1)
    expect(orchestrator.totalCount(p)).toBe(3)
    expect(orchestrator.progressPercent(p)).toBe(33)
    expect(orchestrator.pendingCount(p)).toBe(2)
  })

  it('formats timers and clamps exercise countdowns', () => {
    const current = planned({ plannedDurationSeconds: 90 })

    expect(orchestrator.formatTime(75)).toBe('01:15')
    expect(orchestrator.exerciseCountdownSeconds(current, 40)).toBe(50)
    expect(orchestrator.exerciseCountdownSeconds(current, 120)).toBe(0)
    expect(orchestrator.exerciseTimerExpired(current, 90)).toBe(true)
  })

  it('never counts down or expires an indefinite Planned Exercise (ADR-0067)', () => {
    const indefinite = planned({ plannedDurationSeconds: 0, plannedDurationMode: 'indefinite' })

    expect(orchestrator.exerciseCountdownSeconds(indefinite, 0)).toBe(0)
    expect(orchestrator.exerciseCountdownSeconds(indefinite, 99_999)).toBe(0)
    expect(orchestrator.exerciseTimerExpired(indefinite, 0)).toBe(false)
    expect(orchestrator.exerciseTimerExpired(indefinite, 99_999)).toBe(false)
  })

  it('resolves criteria from the right source', () => {
    expect(
      orchestrator.resolveCriteriaMet(
        planned({ snapshotSuccessCriteria: { version: 1, type: 'bpm_target', bpm: 100 } }),
        { actualBpm: 105, criteriaMet: null, repCount: 0 },
      ),
    ).toBe(true)

    expect(
      orchestrator.resolveCriteriaMet(
        planned({
          snapshotSuccessCriteria: { version: 1, type: 'repetitions', count: 3 },
        }),
        { actualBpm: null, criteriaMet: null, repCount: 2 },
      ),
    ).toBe(false)

    expect(
      orchestrator.resolveCriteriaMet(
        planned({
          snapshotExerciseType: 'fretboard_notes',
          snapshotSuccessCriteria: { version: 1, type: 'free' },
        }),
        { actualBpm: null, criteriaMet: false, repCount: 0 },
      ),
    ).toBe(false)
  })

  it('resolves the Instructions Gate for all 3 preference values × both recommendation values (ADR-0068)', () => {
    expect(orchestrator.instructionsGateApplies(true, 'respect_exercise')).toBe(true)
    expect(orchestrator.instructionsGateApplies(false, 'respect_exercise')).toBe(false)
    expect(orchestrator.instructionsGateApplies(true, 'always')).toBe(true)
    expect(orchestrator.instructionsGateApplies(false, 'always')).toBe(true)
    expect(orchestrator.instructionsGateApplies(true, 'never')).toBe(false)
    expect(orchestrator.instructionsGateApplies(false, 'never')).toBe(false)
  })

  it('creates an empty execution draft', () => {
    expect(orchestrator.emptyDraft()).toEqual({
      rating: 0,
      actualBpm: null,
      criteriaMet: null,
      checklistResults: null,
      execNotes: null,
      repCount: 0,
      showRatingRequired: false,
    })
  })
})
