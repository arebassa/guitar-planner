import { describe, it, expect, vi } from 'vitest'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import type { ExerciseRepository } from '../domain/ports/exercise.repository.js'
import type { Exercise } from '../domain/model/exercise.entity.js'

function makeRepo(overrides: Partial<ExerciseRepository> = {}): ExerciseRepository {
  return {
    findById: vi.fn(),
    findAll: vi.fn(async () => []),
    create: vi.fn(
      async (data) =>
        ({
          id: 'new-id',
          name: data.name,
          description: data.description ?? null,
          difficulty: data.difficulty,
          bpm: data.bpm ?? null,
          notes: data.notes ?? null,
          manualPriority: data.manualPriority ?? null,
          maintenanceFrequency: data.maintenanceFrequency ?? null,
          fixedDuration: data.fixedDuration ?? false,
          minDurationMinutes: data.minDurationMinutes ?? null,
          maxDurationMinutes: data.maxDurationMinutes ?? null,
          targetDurationMinutes: data.targetDurationMinutes ?? null,
          bpmProgressionStep: data.bpmProgressionStep ?? null,
          favorite: data.favorite ?? false,
          archived: false,
          temporaryBlockUntil: data.temporaryBlockUntil ?? null,
          type: 'general',
          categoryIds: data.categoryIds,
          categories: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        }) as Exercise,
    ),
    update: vi.fn(),
    archive: vi.fn(),
    duplicate: vi.fn(),
    hasPendingPractices: vi.fn(async () => false),
    ...overrides,
  }
}

describe('CreateExercise', () => {
  it('creates an exercise with valid difficulty', async () => {
    const repo = makeRepo()
    const useCase = new CreateExercise(repo)

    const result = await useCase.execute({
      name: 'Escala mayor',
      difficulty: 3,
      categoryIds: ['cat-1'],
    })

    expect(repo.create).toHaveBeenCalledOnce()
    expect(result.name).toBe('Escala mayor')
    expect(result.difficulty).toBe(3)
    expect(result.archived).toBe(false)
  })

  it('throws when difficulty is missing', async () => {
    const repo = makeRepo()
    const useCase = new CreateExercise(repo)

    await expect(
      useCase.execute({ name: 'Test', difficulty: undefined as never, categoryIds: ['cat-1'] }),
    ).rejects.toThrow('Difficulty is required')
  })

  it('throws when difficulty is out of range', async () => {
    const repo = makeRepo()
    const useCase = new CreateExercise(repo)

    await expect(
      useCase.execute({ name: 'Test', difficulty: 6, categoryIds: ['cat-1'] }),
    ).rejects.toThrow('Difficulty must be between 1 and 5')
  })

  it('throws when no categories provided', async () => {
    const repo = makeRepo()
    const useCase = new CreateExercise(repo)

    await expect(useCase.execute({ name: 'Test', difficulty: 2, categoryIds: [] })).rejects.toThrow(
      'at least one category',
    )
  })
})
