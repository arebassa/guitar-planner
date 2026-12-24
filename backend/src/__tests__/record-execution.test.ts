import { describe, it, expect, vi } from 'vitest'
import { RecordExecution } from '../application/usecases/RecordExecution.js'
import { SkipExercise } from '../application/usecases/SkipExercise.js'
import type { ExecutionRepository } from '../domain/ports/execution.repository.js'
import type { Practice, PlannedExercise } from '../domain/model/practice.entity.js'

function makePe(overrides: Partial<PlannedExercise> = {}): PlannedExercise {
  return {
    id: 'pe-1',
    practiceId: 'p-1',
    exerciseId: 'ex-1',
    exerciseInstructions: null,
    exerciseInstructionsGateRecommended: false,
    variationId: null,
    state: 'pending',
    inclusionReasonKey: 'low_recent_practice',
    order: 1,
    plannedDurationSeconds: 1200,
    plannedDurationMode: 'timed',
    snapshotExerciseName: 'Escala mayor',
    snapshotDifficulty: 3,
    snapshotBpm: null,
    snapshotCategoryName: 'Técnica',
    snapshotSuccessCriteria: null,
    snapshotVariationName: null,
    snapshotVariationBpm: null,
    snapshotVariationDifficulty: null,
    snapshotExerciseType: null,
    snapshotPayload: null,
    snapshotMetronomePresetId: null,
    snapshotVariationMetronomePresetId: null,
    execution: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

function makePractice(overrides: Partial<Practice> = {}): Practice {
  return {
    id: 'p-1',
    templateId: null,
    state: 'in_progress',
    type: 'normal',
    totalDurationMinutes: 60,
    overallRating: null,
    notes: null,
    regeneratedFromId: null,
    scheduledDate: null,
    label: null,
    snapshotTemplateName: null,
    preStartCountdownSeconds: 0,
    startedAt: new Date(),
    completedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    plannedExercises: [makePe()],
    ...overrides,
  }
}

function makeRepo(overrides: Partial<ExecutionRepository> = {}): ExecutionRepository {
  return {
    findById: vi.fn().mockResolvedValue(makePractice()),
    findActive: vi.fn().mockResolvedValue(null),
    start: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    execute: vi.fn().mockResolvedValue(makePractice()),
    skip: vi.fn().mockResolvedValue(makePractice()),
    complete: vi.fn(),
    endRest: vi.fn(),
    ...overrides,
  }
}

describe('RecordExecution — rating validation', () => {
  it('throws 400 when rating is missing', async () => {
    const uc = new RecordExecution(makeRepo())
    await expect(uc.execute('p-1', 'pe-1', { rating: 0 })).rejects.toMatchObject({ status: 400 })
  })

  it('throws 400 when rating is above 5', async () => {
    const uc = new RecordExecution(makeRepo())
    await expect(uc.execute('p-1', 'pe-1', { rating: 6 })).rejects.toMatchObject({ status: 400 })
  })

  it('throws 400 when rating is below 1', async () => {
    const uc = new RecordExecution(makeRepo())
    await expect(uc.execute('p-1', 'pe-1', { rating: -1 })).rejects.toMatchObject({ status: 400 })
  })

  it('calls repo.execute with valid rating', async () => {
    const repo = makeRepo()
    const uc = new RecordExecution(repo)
    await uc.execute('p-1', 'pe-1', { rating: 4 })
    expect(repo.execute).toHaveBeenCalledWith('p-1', 'pe-1', { rating: 4 })
  })

  it.each([-1, 1.5, '60'])('throws 400 when durationSeconds is %s', async (durationSeconds) => {
    const repo = makeRepo()
    const uc = new RecordExecution(repo)
    await expect(
      uc.execute('p-1', 'pe-1', { rating: 3, durationSeconds: durationSeconds as number }),
    ).rejects.toMatchObject({ status: 400 })
    expect(repo.execute).not.toHaveBeenCalled()
  })

  it.each([0, 720, null])('accepts durationSeconds %s', async (durationSeconds) => {
    const repo = makeRepo()
    await new RecordExecution(repo).execute('p-1', 'pe-1', { rating: 3, durationSeconds })
    expect(repo.execute).toHaveBeenCalledWith('p-1', 'pe-1', { rating: 3, durationSeconds })
  })

  it('throws 409 when practice is not in_progress', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(makePractice({ state: 'pending' })),
    })
    const uc = new RecordExecution(repo)
    await expect(uc.execute('p-1', 'pe-1', { rating: 3 })).rejects.toMatchObject({ status: 409 })
  })

  it('throws 404 when plannedExercise not found', async () => {
    const repo = makeRepo()
    const uc = new RecordExecution(repo)
    await expect(uc.execute('p-1', 'nonexistent', { rating: 3 })).rejects.toMatchObject({
      status: 404,
    })
  })

  it('throws 409 when plannedExercise is already performed', async () => {
    const repo = makeRepo({
      findById: vi
        .fn()
        .mockResolvedValue(makePractice({ plannedExercises: [makePe({ state: 'performed' })] })),
    })
    const uc = new RecordExecution(repo)
    await expect(uc.execute('p-1', 'pe-1', { rating: 3 })).rejects.toMatchObject({ status: 409 })
  })
})

describe('SkipExercise — validation', () => {
  it('throws 404 if practice not found', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) })
    const uc = new SkipExercise(repo)
    await expect(uc.execute('p-1', 'pe-1')).rejects.toMatchObject({ status: 404 })
  })

  it('throws 409 if practice not in_progress', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(makePractice({ state: 'paused' })),
    })
    const uc = new SkipExercise(repo)
    await expect(uc.execute('p-1', 'pe-1')).rejects.toMatchObject({ status: 409 })
  })

  it('calls repo.skip for a pending exercise', async () => {
    const repo = makeRepo()
    const uc = new SkipExercise(repo)
    await uc.execute('p-1', 'pe-1')
    expect(repo.skip).toHaveBeenCalledWith('p-1', 'pe-1')
  })
})
