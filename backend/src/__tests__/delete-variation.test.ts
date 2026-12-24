import { describe, it, expect, vi } from 'vitest'
import { DeleteVariation } from '../application/usecases/DeleteVariation.js'
import type { VariationRepository } from '../domain/ports/variation.repository.js'
import type { Variation } from '../domain/model/variation.entity.js'

const baseVariation: Variation = {
  id: 'var-1',
  source: 'user',
  exerciseId: 'ex-1',
  name: 'Test Variation',
  description: null,
  difficulty: null,
  bpm: null,
  key: null,
  pattern: null,
  fingering: null,
  state: 'accepted',
  notes: null,
  payload: { version: 1 },
  archived: false,
  metronomePresetId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

function makeRepo(overrides: Partial<VariationRepository> = {}): VariationRepository {
  return {
    findById: vi.fn().mockResolvedValue(baseVariation),
    findByExerciseId: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    delete: vi.fn(),
    hasPendingPractices: vi.fn().mockResolvedValue(false),
    hasAnyPracticeHistory: vi.fn().mockResolvedValue(false),
    isPinnedInTemplate: vi.fn().mockResolvedValue(false),
    usesStrummingPattern: vi.fn().mockResolvedValue(false),
    ...overrides,
  }
}

describe('DeleteVariation', () => {
  it('deletes the variation when it has no practice history', async () => {
    const repo = makeRepo()
    await new DeleteVariation(repo).execute('var-1')
    expect(repo.delete).toHaveBeenCalledWith('var-1')
  })

  it('throws 404 when variation not found', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) })
    await expect(new DeleteVariation(repo).execute('missing')).rejects.toMatchObject({
      status: 404,
    })
  })

  it('throws 409 when the variation has practice history', async () => {
    const repo = makeRepo({ hasAnyPracticeHistory: vi.fn().mockResolvedValue(true) })
    await expect(new DeleteVariation(repo).execute('var-1')).rejects.toMatchObject({ status: 409 })
    expect(repo.delete).not.toHaveBeenCalled()
  })

  it('throws 409 when a template block pins the variation (ADR-0075)', async () => {
    const repo = makeRepo({ isPinnedInTemplate: vi.fn().mockResolvedValue(true) })
    await expect(new DeleteVariation(repo).execute('var-1')).rejects.toMatchObject({ status: 409 })
    expect(repo.delete).not.toHaveBeenCalled()
  })
})
