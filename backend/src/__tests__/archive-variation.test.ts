import { describe, it, expect, vi } from 'vitest'
import { ArchiveVariation } from '../application/usecases/ArchiveVariation.js'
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
    archive: vi.fn().mockResolvedValue({ ...baseVariation, archived: true }),
    delete: vi.fn(),
    hasPendingPractices: vi.fn().mockResolvedValue(false),
    hasAnyPracticeHistory: vi.fn().mockResolvedValue(false),
    isPinnedInTemplate: vi.fn().mockResolvedValue(false),
    usesStrummingPattern: vi.fn().mockResolvedValue(false),
    ...overrides,
  }
}

describe('ArchiveVariation', () => {
  it('archives when no pending practices', async () => {
    const result = await new ArchiveVariation(makeRepo()).execute('var-1')
    expect(result.archived).toBe(true)
  })

  it('throws 404 when variation not found', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) })
    await expect(new ArchiveVariation(repo).execute('missing')).rejects.toMatchObject({
      status: 404,
    })
  })

  it('throws 409 when pending practices exist', async () => {
    const repo = makeRepo({ hasPendingPractices: vi.fn().mockResolvedValue(true) })
    await expect(new ArchiveVariation(repo).execute('var-1')).rejects.toMatchObject({ status: 409 })
  })
})
