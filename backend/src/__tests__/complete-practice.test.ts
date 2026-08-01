import { describe, it, expect, vi } from 'vitest'
import { CompletePractice } from '../application/usecases/CompletePractice.js'
import type { ExecutionRepository } from '../domain/ports/execution.repository.js'
import type { Practice } from '../domain/model/practice.entity.js'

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
    plannedExercises: [],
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
    execute: vi.fn(),
    skip: vi.fn(),
    complete: vi
      .fn()
      .mockResolvedValue(makePractice({ state: 'completed', completedAt: new Date() })),
    endRest: vi.fn(),
    ...overrides,
  }
}

describe('CompletePractice', () => {
  it('throws 404 if practice not found', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) })
    const uc = new CompletePractice(repo)
    await expect(uc.execute('missing')).rejects.toMatchObject({ status: 404 })
  })

  it('throws 409 if practice is not active', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(makePractice({ state: 'pending' })),
    })
    const uc = new CompletePractice(repo)
    await expect(uc.execute('p-1')).rejects.toMatchObject({ status: 409 })
  })

  it('calls repo.complete when practice is in_progress', async () => {
    const repo = makeRepo()
    const uc = new CompletePractice(repo)
    const result = await uc.execute('p-1')
    expect(repo.complete).toHaveBeenCalledWith('p-1', undefined)
    expect(result.state).toBe('completed')
  })

  it('calls repo.complete with overallRating and notes when provided', async () => {
    const repo = makeRepo()
    const uc = new CompletePractice(repo)
    await uc.execute('p-1', { overallRating: 4, notes: 'great session' })
    expect(repo.complete).toHaveBeenCalledWith('p-1', { overallRating: 4, notes: 'great session' })
  })

  it('calls repo.complete when practice is paused', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue(makePractice({ state: 'paused' })),
      complete: vi
        .fn()
        .mockResolvedValue(makePractice({ state: 'partially_completed', completedAt: new Date() })),
    })
    const uc = new CompletePractice(repo)
    const result = await uc.execute('p-1')
    expect(repo.complete).toHaveBeenCalledWith('p-1', undefined)
    expect(result.state).toBe('partially_completed')
  })
})
