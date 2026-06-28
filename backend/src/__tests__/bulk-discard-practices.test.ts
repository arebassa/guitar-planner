import { describe, it, expect, vi } from 'vitest'
import { CountPendingPractices } from '../application/usecases/CountPendingPractices.js'
import { BulkDiscardPractices } from '../application/usecases/BulkDiscardPractices.js'
import type { PracticeRepository } from '../domain/ports/practice.repository.js'

function makeRepo(overrides: Partial<PracticeRepository> = {}): PracticeRepository {
  return {
    getCategoryDescendantIds: vi.fn(),
    findEligibleExercises: vi.fn(),
    getExerciseHistories: vi.fn(),
    getRecentlyPracticedIds: vi.fn(),
    create: vi.fn(),
    findPending: vi.fn(),
    findByDate: vi.fn(),
    findUnscheduled: vi.fn(),
    findById: vi.fn(),
    findHistory: vi.fn(),
    discard: vi.fn(),
    updateSchedule: vi.fn(),
    getDistinctLabels: vi.fn(),
    countPendingByRange: vi.fn(),
    discardPendingByRange: vi.fn(),
    ...overrides,
  } as unknown as PracticeRepository
}

const from = new Date('2026-06-01')
const to = new Date('2026-06-30')

describe('CountPendingPractices', () => {
  it('delegates to repo with correct args', async () => {
    const repo = makeRepo({ countPendingByRange: vi.fn().mockResolvedValue(5) })
    const uc = new CountPendingPractices(repo)
    const result = await uc.execute(from, to, [1, 3, 5])
    expect(result).toBe(5)
    expect(repo.countPendingByRange).toHaveBeenCalledWith(from, to, [1, 3, 5])
  })

  it('passes empty weekdays when no filter', async () => {
    const repo = makeRepo({ countPendingByRange: vi.fn().mockResolvedValue(3) })
    const uc = new CountPendingPractices(repo)
    await uc.execute(from, to, [])
    expect(repo.countPendingByRange).toHaveBeenCalledWith(from, to, [])
  })
})

describe('BulkDiscardPractices', () => {
  it('delegates to repo with correct args', async () => {
    const repo = makeRepo({ discardPendingByRange: vi.fn().mockResolvedValue(undefined) })
    const uc = new BulkDiscardPractices(repo)
    await uc.execute(from, to, [2, 4])
    expect(repo.discardPendingByRange).toHaveBeenCalledWith(from, to, [2, 4])
  })

  it('delegates with empty weekdays', async () => {
    const repo = makeRepo({ discardPendingByRange: vi.fn().mockResolvedValue(undefined) })
    const uc = new BulkDiscardPractices(repo)
    await uc.execute(from, to, [])
    expect(repo.discardPendingByRange).toHaveBeenCalledWith(from, to, [])
  })
})
