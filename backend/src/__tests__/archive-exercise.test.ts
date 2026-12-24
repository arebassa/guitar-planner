import { describe, it, expect, vi } from 'vitest'
import { ArchiveExercise } from '../application/usecases/ArchiveExercise.js'
import type { ExerciseRepository } from '../domain/ports/exercise.repository.js'
import type { Exercise } from '../domain/model/exercise.entity.js'

function makeExercise(id = 'ex-1'): Exercise {
  return {
    id,
    source: 'user',
    name: 'Test',
    successCriteria: null,
    difficulty: 3,
    bpm: null,
    instructions: null,
    manualPriority: null,
    maintenanceFrequency: null,
    fixedDuration: false,
    minDurationMinutes: null,
    maxDurationMinutes: null,
    targetDurationMinutes: null,
    bpmProgressionStep: null,
    favorite: false,
    archived: false,
    temporaryBlockUntil: null,
    physicalIntensity: 3,
    isWarmup: false,
    instructionsGateRecommended: false,
    metronomePresetId: null,
    type: 'free',
    payload: { version: 1 },
    url: null,
    categories: [],
    title: null,
    artistComposer: null,
    section: null,
    pieceStatusKey: null,
    currentBpm: null,
    targetBpm: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }
}

function makeRepo(hasPending: boolean): ExerciseRepository {
  return {
    findById: vi.fn(async () => makeExercise()),
    findAll: vi.fn(async () => []),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(async () => ({ ...makeExercise(), archived: true })),
    duplicate: vi.fn(),
    delete: vi.fn(),
    hasPendingPractices: vi.fn(async () => hasPending),
    hasAnyPracticeHistory: vi.fn(async () => false),
    countReferencingBlocks: vi.fn(async () => 0),
    hasActiveChordProgressionReferencingPattern: vi.fn(async () => false),
    hasExerciseOrVariationReferencingMetronomePreset: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChord: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChordFingering: vi.fn(async () => false),
  }
}

describe('ArchiveExercise', () => {
  it('archives exercise when no pending practices', async () => {
    const repo = makeRepo(false)
    const useCase = new ArchiveExercise(repo)

    const result = await useCase.execute('ex-1')

    expect(repo.archive).toHaveBeenCalledWith('ex-1')
    expect(result.archived).toBe(true)
  })

  it('throws when exercise has pending practices', async () => {
    const repo = makeRepo(true)
    const useCase = new ArchiveExercise(repo)

    await expect(useCase.execute('ex-1')).rejects.toThrow('pending practice')
  })

  it('throws when exercise not found', async () => {
    const repo = makeRepo(false)
    repo.findById = vi.fn(async () => null)
    const useCase = new ArchiveExercise(repo)

    await expect(useCase.execute('nonexistent')).rejects.toThrow('not found')
  })
})
