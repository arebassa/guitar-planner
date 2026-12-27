import type { StrummingPatternRepository } from '../domain/ports/strumming-pattern.repository.js'
import { describe, it, expect, vi } from 'vitest'
import { StartQuickPractice } from '../application/usecases/StartQuickPractice.js'
import type { PracticeRepository, PinnedExercise } from '../domain/ports/practice.repository.js'
import type { Practice } from '../domain/model/practice.entity.js'

const basePractice: Practice = {
  id: 'practice-1',
  templateId: null,
  state: 'in_progress',
  type: 'normal',
  totalDurationMinutes: 15,
  overallRating: null,
  notes: null,
  plannedExercises: [],
  regeneratedFromId: null,
  scheduledDate: null,
  label: null,
  snapshotTemplateName: null,
  preStartCountdownSeconds: 0,
  startedAt: new Date(),
  completedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const pinnedExercise: PinnedExercise = {
  id: 'ex-1',
  name: 'Escala mayor',
  type: 'free',
  payload: { version: 1 },
  difficulty: 3,
  bpm: 90,
  manualPriority: null,
  temporaryBlockUntil: null,
  metronomePresetId: null,
  acceptedVariation: {
    id: 'var-1',
    name: 'Variación rápida',
    difficulty: 5,
    bpm: 140,
    metronomePresetId: 'preset-var',
  },
  successCriteria: null,
  physicalIntensity: 3,
  isWarmup: false,
  archived: false,
  categoryName: 'Técnica',
}

function makePracticeRepo(overrides: Partial<PracticeRepository> = {}): PracticeRepository {
  return {
    getCategoryDescendantIds: vi.fn().mockResolvedValue([]),
    findEligibleExercises: vi.fn().mockResolvedValue([]),
    findExerciseForPinning: vi.fn().mockResolvedValue(pinnedExercise),
    findPinnedVariation: vi.fn().mockResolvedValue(null),
    getExerciseHistories: vi.fn().mockResolvedValue(new Map()),
    getRecentlyPracticedIds: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue(basePractice),
    createMany: vi.fn(),
    findPending: vi.fn().mockResolvedValue([]),
    findByDate: vi.fn().mockResolvedValue([]),
    findUnscheduled: vi.fn().mockResolvedValue([]),
    findById: vi.fn().mockResolvedValue(basePractice),
    findHistory: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 }),
    discard: vi.fn(),
    updateSchedule: vi.fn().mockResolvedValue(basePractice),
    getDistinctLabels: vi.fn().mockResolvedValue([]),
    countPendingByRange: vi.fn().mockResolvedValue(0),
    discardPendingByRange: vi.fn(),
    ...overrides,
  }
}

const createdArg = (repo: PracticeRepository) =>
  (repo.create as ReturnType<typeof vi.fn>).mock.calls[0][0]

describe('StartQuickPractice', () => {
  it('creates a Practice with no templateId, in_progress, and one PlannedExercise', async () => {
    const practiceRepo = makePracticeRepo()

    await new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300)

    const arg = createdArg(practiceRepo)
    expect(arg.templateId).toBeNull()
    expect(arg.state).toBe('in_progress')
    expect(arg.startedAt).toBeInstanceOf(Date)
    expect(arg.totalDurationMinutes).toBe(5)
    expect(arg.plannedExercises).toHaveLength(1)
  })

  it('ignores any accepted Variation — always snapshots the base Exercise', async () => {
    const practiceRepo = makePracticeRepo()

    await new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300)

    const pe = createdArg(practiceRepo).plannedExercises[0]
    expect(pe.variationId).toBeNull()
    expect(pe.snapshotDifficulty).toBe(3) // exercise's own, not the Variation's 5
    expect(pe.snapshotBpm).toBe(90) // exercise's own, not the Variation's 140
    expect(pe.snapshotVariationName).toBeNull()
    expect(pe.snapshotMetronomePresetId).toBeNull()
  })

  it('passes plannedDurationMode/seconds through to the PlannedExercise', async () => {
    const practiceRepo = makePracticeRepo()

    await new StartQuickPractice(practiceRepo).execute('ex-1', 'indefinite', 0)

    const pe = createdArg(practiceRepo).plannedExercises[0]
    expect(pe.plannedDurationMode).toBe('indefinite')
    expect(pe.plannedDurationSeconds).toBe(0)
    expect(createdArg(practiceRepo).totalDurationMinutes).toBe(0)
  })

  it('defaults preStartCountdownSeconds to 0 when omitted', async () => {
    const practiceRepo = makePracticeRepo()

    await new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300)

    expect(createdArg(practiceRepo).preStartCountdownSeconds).toBe(0)
  })

  it('passes a given preStartCountdownSeconds through to the created Practice', async () => {
    const practiceRepo = makePracticeRepo()

    await new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300, 5)

    expect(createdArg(practiceRepo).preStartCountdownSeconds).toBe(5)
  })

  it('rejects a preStartCountdownSeconds outside 0-10', async () => {
    const practiceRepo = makePracticeRepo()

    await expect(
      new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300, 11),
    ).rejects.toThrow(/preStartCountdownSeconds/)
    expect(practiceRepo.create).not.toHaveBeenCalled()
  })

  it('tags the PlannedExercise with the quick_practice inclusion reason', async () => {
    const practiceRepo = makePracticeRepo()

    await new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300)

    expect(createdArg(practiceRepo).plannedExercises[0].inclusionReasonKey).toBe('quick_practice')
  })

  it('rejects a timed duration of 0 seconds before touching the repository', async () => {
    const practiceRepo = makePracticeRepo()

    await expect(new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 0)).rejects.toThrow(
      /greater than 0/,
    )
    expect(practiceRepo.findExerciseForPinning).not.toHaveBeenCalled()
    expect(practiceRepo.create).not.toHaveBeenCalled()
  })

  it('rejects an indefinite duration with non-zero seconds', async () => {
    const practiceRepo = makePracticeRepo()

    await expect(
      new StartQuickPractice(practiceRepo).execute('ex-1', 'indefinite', 60),
    ).rejects.toThrow(/exactly 0/)
    expect(practiceRepo.create).not.toHaveBeenCalled()
  })

  it('throws 404 when the Exercise does not exist', async () => {
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue(null),
    })

    await expect(
      new StartQuickPractice(practiceRepo).execute('missing', 'timed', 300),
    ).rejects.toMatchObject({ status: 404 })
    expect(practiceRepo.create).not.toHaveBeenCalled()
  })

  it('throws 409 when the Exercise is archived', async () => {
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue({ ...pinnedExercise, archived: true }),
    })

    await expect(
      new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300),
    ).rejects.toMatchObject({ status: 409 })
    expect(practiceRepo.create).not.toHaveBeenCalled()
  })

  it('throws 409 when the Exercise has an active Temporary Block', async () => {
    const future = new Date(Date.now() + 86_400_000)
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi
        .fn()
        .mockResolvedValue({ ...pinnedExercise, temporaryBlockUntil: future }),
    })

    await expect(
      new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300),
    ).rejects.toMatchObject({ status: 409 })
    expect(practiceRepo.create).not.toHaveBeenCalled()
  })

  it('allows an Exercise whose Temporary Block has already expired', async () => {
    const past = new Date(Date.now() - 86_400_000)
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi
        .fn()
        .mockResolvedValue({ ...pinnedExercise, temporaryBlockUntil: past }),
    })

    await expect(
      new StartQuickPractice(practiceRepo).execute('ex-1', 'timed', 300),
    ).resolves.toBeDefined()
    expect(practiceRepo.create).toHaveBeenCalled()
  })
})

describe('StartQuickPractice — strumming pattern copy (ADR-0076)', () => {
  it('stores a copy of the Exercise pattern in the snapshot', async () => {
    const repo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue({
        ...pinnedExercise,
        type: 'strumming',
        payload: { version: 2, strummingPatternId: 'pat-1' },
      }),
    })
    const patterns = {
      findById: vi.fn().mockResolvedValue({ id: 'pat-1', name: 'Rock' }),
    } as unknown as StrummingPatternRepository

    await new StartQuickPractice(repo, undefined, undefined, patterns).execute('ex-1', 'timed', 300)

    expect(createdArg(repo).plannedExercises[0].snapshotPayload).toMatchObject({
      strummingPattern: { id: 'pat-1', name: 'Rock' },
    })
  })
})
