import { describe, it, expect, vi } from 'vitest'
import { GeneratePractice } from '../application/usecases/GeneratePractice.js'
import type { TemplateRepository } from '../domain/ports/template.repository.js'
import type { PracticeRepository, ExerciseForScoring } from '../domain/ports/practice.repository.js'
import type {
  ExerciseScoringPort,
  ScoredCandidate,
  CandidateExercise,
} from '../domain/ports/exercise-scoring.port.js'
import type { PracticeTemplate } from '../domain/model/template.entity.js'
import type { Practice } from '../domain/model/practice.entity.js'

const baseBlock = {
  id: 'block-1',
  templateId: 'tmpl-1',
  categoryId: 'cat-1',
  categoryName: 'Técnica',
  durationPercent: 100,
  minExercises: 1,
  maxExercises: 3,
  inheritSubcategories: true,
  order: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const baseTemplate: PracticeTemplate = {
  id: 'tmpl-1',
  name: 'Rutina',
  description: null,
  totalDurationMinutes: 60,
  restBetweenExercises: true,
  restDurationSeconds: 30,
  longRestEveryNExercises: null,
  archived: false,
  blocks: [baseBlock],
  createdAt: new Date(),
  updatedAt: new Date(),
}

const basePractice: Practice = {
  id: 'practice-1',
  templateId: 'tmpl-1',
  state: 'pending',
  type: 'normal',
  totalDurationMinutes: 60,
  overallRating: null,
  notes: null,
  plannedExercises: [],
  regeneratedFromId: null,
  scheduledDate: null,
  label: null,
  startedAt: null,
  completedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const eligibleExercise: ExerciseForScoring = {
  id: 'ex-1',
  name: 'Escala mayor',
  type: 'free',
  payload: { version: 1 },
  difficulty: 3,
  bpm: null,
  manualPriority: null,
  temporaryBlockUntil: null,
  acceptedVariation: null,
  successCriteria: null,
  physicalIntensity: 3,
  isWarmup: false,
}

function makeTemplateRepo(overrides: Partial<TemplateRepository> = {}): TemplateRepository {
  return {
    findById: vi.fn().mockResolvedValue(baseTemplate),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue(baseTemplate),
    update: vi.fn().mockResolvedValue(baseTemplate),
    archive: vi.fn().mockResolvedValue(baseTemplate),
    isDefaultOptimalTemplate: vi.fn().mockResolvedValue(false),
    countEligibleExercises: vi.fn().mockResolvedValue(0),
    ...overrides,
  }
}

function makePracticeRepo(overrides: Partial<PracticeRepository> = {}): PracticeRepository {
  return {
    getCategoryDescendantIds: vi.fn().mockResolvedValue(['cat-1', 'cat-child-1']),
    findEligibleExercises: vi.fn().mockResolvedValue([eligibleExercise]),
    getExerciseHistories: vi.fn().mockResolvedValue(new Map()),
    getRecentlyPracticedIds: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue(basePractice),
    findPending: vi.fn().mockResolvedValue([]),
    findByDate: vi.fn().mockResolvedValue([]),
    findUnscheduled: vi.fn().mockResolvedValue([]),
    findById: vi.fn().mockResolvedValue(basePractice),
    findHistory: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 }),
    discard: vi.fn().mockResolvedValue(undefined),
    updateSchedule: vi.fn().mockResolvedValue(basePractice),
    getDistinctLabels: vi.fn().mockResolvedValue([]),
    countPendingByRange: vi.fn().mockResolvedValue(0),
    discardPendingByRange: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

function makeScoring(): ExerciseScoringPort {
  return {
    score: vi.fn().mockImplementation(
      (c: CandidateExercise): ScoredCandidate => ({
        candidate: c,
        score: 50,
        inclusionReasonKey: 'low_recent_practice',
      }),
    ),
  }
}

describe('GeneratePractice', () => {
  it('throws 404 when template not found', async () => {
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(null) })
    const uc = new GeneratePractice(tmplRepo, makePracticeRepo(), makeScoring())
    await expect(uc.execute('missing', 1)).rejects.toMatchObject({ status: 404 })
  })

  it('throws 400 when count is out of range', async () => {
    const uc = new GeneratePractice(makeTemplateRepo(), makePracticeRepo(), makeScoring())
    await expect(uc.execute('tmpl-1', 0)).rejects.toMatchObject({ status: 400 })
    await expect(uc.execute('tmpl-1', 11)).rejects.toMatchObject({ status: 400 })
  })

  it('excludes temporarily blocked exercises', async () => {
    const blockedExercise: ExerciseForScoring = {
      ...eligibleExercise,
      id: 'ex-blocked',
      temporaryBlockUntil: new Date(Date.now() + 86_400_000), // tomorrow
    }
    const practiceRepo = makePracticeRepo({
      findEligibleExercises: vi.fn().mockResolvedValue([blockedExercise, eligibleExercise]),
    })
    const scoring = makeScoring()
    const uc = new GeneratePractice(makeTemplateRepo(), practiceRepo, scoring)
    await uc.execute('tmpl-1', 1)

    const scoredIds = (scoring.score as ReturnType<typeof vi.fn>).mock.calls.map(
      (call: unknown[]) => (call[0] as CandidateExercise).id,
    )
    expect(scoredIds).not.toContain('ex-blocked')
    expect(scoredIds).toContain('ex-1')
  })

  it('passes only [categoryId] to findEligibleExercises when inheritSubcategories=false', async () => {
    const block = { ...baseBlock, inheritSubcategories: false }
    const template = { ...baseTemplate, blocks: [block] }
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(template) })
    const practiceRepo = makePracticeRepo()
    const uc = new GeneratePractice(tmplRepo, practiceRepo, makeScoring())
    await uc.execute('tmpl-1', 1)

    expect(practiceRepo.getCategoryDescendantIds).not.toHaveBeenCalled()
    expect(practiceRepo.findEligibleExercises).toHaveBeenCalledWith([block.categoryId])
  })

  it('uses descendant category IDs when inheritSubcategories=true', async () => {
    const practiceRepo = makePracticeRepo()
    const uc = new GeneratePractice(makeTemplateRepo(), practiceRepo, makeScoring())
    await uc.execute('tmpl-1', 1)

    expect(practiceRepo.getCategoryDescendantIds).toHaveBeenCalledWith(baseBlock.categoryId)
    expect(practiceRepo.findEligibleExercises).toHaveBeenCalledWith(['cat-1', 'cat-child-1'])
  })

  it('creates one practice per count', async () => {
    const practiceRepo = makePracticeRepo()
    const uc = new GeneratePractice(makeTemplateRepo(), practiceRepo, makeScoring())
    await uc.execute('tmpl-1', 3)
    expect(practiceRepo.create).toHaveBeenCalledTimes(3)
  })
})
