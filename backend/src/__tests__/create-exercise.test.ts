import { describe, it, expect, vi } from 'vitest'
import { CreateExercise } from '../application/usecases/CreateExercise.js'
import type { ExerciseRepository } from '../domain/ports/exercise.repository.js'
import type { CatalogPort } from '../domain/ports/catalog.port.js'
import type { Exercise } from '../domain/model/exercise.entity.js'
import { ExerciseTypeRegistryAdapter } from '../infrastructure/adapters/exercise-type/exercise-type-registry.adapter.js'
import { FreeExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/free-exercise-type.plugin.js'
import { RepertoireExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/repertoire-exercise-type.plugin.js'

function makeRepo(overrides: Partial<ExerciseRepository> = {}): ExerciseRepository {
  return {
    findById: vi.fn(),
    findAll: vi.fn(async () => []),
    create: vi.fn(
      async (data) =>
        ({
          id: 'new-id',
          source: 'user',
          name: data.name,
          successCriteria: data.successCriteria ?? null,
          difficulty: data.difficulty,
          bpm: data.bpm ?? null,
          instructions: data.instructions ?? null,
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
          physicalIntensity: data.physicalIntensity ?? 3,
          isWarmup: data.isWarmup ?? false,
          instructionsGateRecommended: data.instructionsGateRecommended ?? false,
          metronomePresetId: data.metronomePresetId ?? null,
          type: data.type ?? 'free',
          payload: data.payload ?? {},
          url: data.url ?? null,
          categories: [],
          title: data.title ?? null,
          artistComposer: data.artistComposer ?? null,
          section: data.section ?? null,
          pieceStatusKey: data.pieceStatusKey ?? null,
          currentBpm: data.currentBpm ?? null,
          targetBpm: data.targetBpm ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        }) as Exercise,
    ),
    update: vi.fn(),
    archive: vi.fn(),
    duplicate: vi.fn(),
    delete: vi.fn(),
    hasPendingPractices: vi.fn(async () => false),
    hasAnyPracticeHistory: vi.fn(async () => false),
    countReferencingBlocks: vi.fn(async () => 0),
    hasActiveChordProgressionReferencingPattern: vi.fn(async () => false),
    hasExerciseOrVariationReferencingMetronomePreset: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChord: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChordFingering: vi.fn(async () => false),
    ...overrides,
  }
}

function makeCatalog(keys: string[] = []): CatalogPort {
  return {
    getValues: vi.fn(async () => keys.map((key) => ({ key, i18nKey: key, sortOrder: 0 }))),
  }
}

function makeRegistry() {
  const registry = new ExerciseTypeRegistryAdapter()
  registry.register(new FreeExerciseTypePlugin())
  registry.register(new RepertoireExerciseTypePlugin())
  return registry
}

describe('CreateExercise', () => {
  it('creates an exercise with valid difficulty', async () => {
    const repo = makeRepo()
    const useCase = new CreateExercise(repo, makeCatalog(), makeRegistry())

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
    const useCase = new CreateExercise(makeRepo(), makeCatalog(), makeRegistry())

    await expect(
      useCase.execute({ name: 'Test', difficulty: undefined as never, categoryIds: ['cat-1'] }),
    ).rejects.toThrow('Difficulty is required')
  })

  it('throws when difficulty is out of range', async () => {
    const useCase = new CreateExercise(makeRepo(), makeCatalog(), makeRegistry())

    await expect(
      useCase.execute({ name: 'Test', difficulty: 6, categoryIds: ['cat-1'] }),
    ).rejects.toThrow('Difficulty must be between 1 and 5')
  })

  it('throws when no categories provided', async () => {
    const useCase = new CreateExercise(makeRepo(), makeCatalog(), makeRegistry())

    await expect(useCase.execute({ name: 'Test', difficulty: 2, categoryIds: [] })).rejects.toThrow(
      'at least one category',
    )
  })

  it('creates a repertoire exercise with valid status key', async () => {
    const repo = makeRepo()
    const useCase = new CreateExercise(repo, makeCatalog(['reading', 'tempo']), makeRegistry())

    const result = await useCase.execute({
      name: 'Romance',
      difficulty: 4,
      categoryIds: ['cat-1'],
      type: 'repertoire',
      title: 'Romance Anónimo',
      artistComposer: 'Anónimo',
      pieceStatusKey: 'reading',
      currentBpm: 80,
      targetBpm: 120,
    })

    expect(result.type).toBe('repertoire')
    expect(result.title).toBe('Romance Anónimo')
    expect(result.pieceStatusKey).toBe('reading')
    expect(result.currentBpm).toBe(80)
    expect(result.targetBpm).toBe(120)
  })

  it('throws 422 when pieceStatusKey is invalid', async () => {
    const useCase = new CreateExercise(
      makeRepo(),
      makeCatalog(['reading', 'tempo']),
      makeRegistry(),
    )

    await expect(
      useCase.execute({
        name: 'Test',
        difficulty: 3,
        categoryIds: ['cat-1'],
        type: 'repertoire',
        pieceStatusKey: 'invalid_key',
      }),
    ).rejects.toMatchObject({ status: 422 })
  })
})
