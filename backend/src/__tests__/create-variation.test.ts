import { describe, it, expect, vi } from 'vitest'
import { CreateVariation } from '../application/usecases/CreateVariation.js'
import type { VariationRepository } from '../domain/ports/variation.repository.js'
import type { ExerciseRepository } from '../domain/ports/exercise.repository.js'
import type { Variation } from '../domain/model/variation.entity.js'
import type { Exercise } from '../domain/model/exercise.entity.js'

function makeVariationRepo(overrides: Partial<VariationRepository> = {}): VariationRepository {
  return {
    findById: vi.fn(),
    findByExerciseId: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    delete: vi.fn(),
    hasPendingPractices: vi.fn(),
    hasAnyPracticeHistory: vi.fn(),
    isPinnedInTemplate: vi.fn().mockResolvedValue(false),
    ...overrides,
  }
}

function makeExerciseRepo(exercise: Exercise | null): ExerciseRepository {
  return {
    findById: vi.fn().mockResolvedValue(exercise),
    findAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    duplicate: vi.fn(),
    delete: vi.fn(),
    hasPendingPractices: vi.fn(),
    hasAnyPracticeHistory: vi.fn(),
    countReferencingBlocks: vi.fn(async () => 0),
    hasActiveChordProgressionReferencingPattern: vi.fn(async () => false),
    hasExerciseOrVariationReferencingMetronomePreset: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChord: vi.fn(async () => false),
    hasActiveExerciseOrVariationReferencingChordFingering: vi.fn(async () => false),
  }
}

const baseExercise: Exercise = {
  id: 'ex-1',
  name: 'Test Exercise',
  successCriteria: null,
  difficulty: 3,
  bpm: 120,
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

const baseVariation: Variation = {
  id: 'var-1',
  exerciseId: 'ex-1',
  name: 'Slow version',
  description: null,
  difficulty: null,
  bpm: 60,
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

describe('CreateVariation', () => {
  it('creates a variation with accepted state', async () => {
    const repo = makeVariationRepo({ create: vi.fn().mockResolvedValue(baseVariation) })
    const useCase = new CreateVariation(repo, makeExerciseRepo(baseExercise))

    const result = await useCase.execute({ exerciseId: 'ex-1', name: 'Slow version', bpm: 60 })

    expect(result.state).toBe('accepted')
    expect(result.name).toBe('Slow version')
  })

  it('throws 404 when exercise does not exist', async () => {
    const useCase = new CreateVariation(makeVariationRepo(), makeExerciseRepo(null))

    await expect(
      useCase.execute({ exerciseId: 'missing', name: 'Variation' }),
    ).rejects.toMatchObject({ message: 'Exercise not found', status: 404 })
  })

  it('throws when name is empty', async () => {
    const useCase = new CreateVariation(makeVariationRepo(), makeExerciseRepo(baseExercise))

    await expect(useCase.execute({ exerciseId: 'ex-1', name: '   ' })).rejects.toThrow(
      'Variation name cannot be empty',
    )
  })

  it('passes optional fields to repo.create', async () => {
    const createFn = vi.fn().mockResolvedValue(baseVariation)
    const useCase = new CreateVariation(
      makeVariationRepo({ create: createFn }),
      makeExerciseRepo(baseExercise),
    )

    await useCase.execute({
      exerciseId: 'ex-1',
      name: 'Hard version',
      difficulty: 5,
      bpm: 140,
      key: 'C',
      pattern: 'alt',
    })

    expect(createFn).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'accepted', difficulty: 5, bpm: 140, key: 'C' }),
    )
  })
})
