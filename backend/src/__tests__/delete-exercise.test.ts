import { describe, it, expect, vi } from 'vitest'
import { DeleteExercise } from '../application/usecases/DeleteExercise.js'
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

function makeRepo({
  hasHistory = false,
  pinnedBlocks = 0,
}: { hasHistory?: boolean; pinnedBlocks?: number } = {}): ExerciseRepository {
  return {
    findById: vi.fn(async () => makeExercise()),
    findAll: vi.fn(async () => []),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    duplicate: vi.fn(),
    delete: vi.fn(),
    hasPendingPractices: vi.fn(async () => false),
    hasAnyPracticeHistory: vi.fn(async () => hasHistory),
    countReferencingBlocks: vi.fn(async () => pinnedBlocks),
    hasActiveChordProgressionReferencingPattern: vi.fn(async () => false),
    hasExerciseOrVariationReferencingMetronomePreset: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChord: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChordFingering: vi.fn(async () => false),
  }
}

describe('DeleteExercise', () => {
  it('deletes the exercise when it has no practice history and is not pinned', async () => {
    const repo = makeRepo()
    const useCase = new DeleteExercise(repo)

    await useCase.execute('ex-1')

    expect(repo.delete).toHaveBeenCalledWith('ex-1')
  })

  it('throws a 409 with has_practice_history code when the exercise has practice history', async () => {
    const repo = makeRepo({ hasHistory: true })
    const useCase = new DeleteExercise(repo)

    await expect(useCase.execute('ex-1')).rejects.toMatchObject({
      status: 409,
      codes: ['has_practice_history'],
    })
    expect(repo.delete).not.toHaveBeenCalled()
  })

  it('throws a 409 with pinned_in_template code when the exercise is pinned in a block', async () => {
    const repo = makeRepo({ pinnedBlocks: 2 })
    const useCase = new DeleteExercise(repo)

    await expect(useCase.execute('ex-1')).rejects.toMatchObject({
      status: 409,
      codes: ['pinned_in_template'],
      pinnedBlocks: 2,
    })
    expect(repo.delete).not.toHaveBeenCalled()
  })

  it('reports both codes when the exercise has history and is pinned', async () => {
    const repo = makeRepo({ hasHistory: true, pinnedBlocks: 1 })
    const useCase = new DeleteExercise(repo)

    await expect(useCase.execute('ex-1')).rejects.toMatchObject({
      status: 409,
      codes: ['has_practice_history', 'pinned_in_template'],
    })
    expect(repo.delete).not.toHaveBeenCalled()
  })

  it('throws when exercise not found', async () => {
    const repo = makeRepo()
    repo.findById = vi.fn(async () => null)
    const useCase = new DeleteExercise(repo)

    await expect(useCase.execute('nonexistent')).rejects.toThrow('not found')
  })
})
