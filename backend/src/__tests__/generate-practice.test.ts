import { buildSnapshotPayload } from '../domain/services/planned-exercise-snapshot.service.js'
import type { StrummingPatternRepository } from '../domain/ports/strumming-pattern.repository.js'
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
  mode: 'category' as const,
  categoryId: 'cat-1',
  categoryName: 'Técnica',
  exerciseId: null,
  exerciseName: null,
  variationId: null,
  variationName: null,
  durationMode: 'percent' as const,
  durationPercent: 100,
  durationSeconds: null,
  minExercises: 1,
  maxExercises: 3,
  inheritSubcategories: true,
  order: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const baseTemplate: PracticeTemplate = {
  id: 'tmpl-1',
  source: 'user',
  name: 'Rutina',
  description: null,
  totalDurationMinutes: 60,
  restBetweenExercises: true,
  restDurationSeconds: 30,
  longRestEveryNExercises: null,
  longRestDurationSeconds: null,
  preStartCountdownSeconds: 0,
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
  snapshotTemplateName: 'Rutina',
  preStartCountdownSeconds: 0,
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
  metronomePresetId: null,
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
    delete: vi.fn(),
    hasAnyPractice: vi.fn().mockResolvedValue(false),
    isDefaultOptimalTemplate: vi.fn().mockResolvedValue(false),
    countEligibleExercises: vi.fn().mockResolvedValue(0),
    getPinnedExerciseStatus: vi.fn().mockResolvedValue(null),
    ...overrides,
  }
}

function makePracticeRepo(overrides: Partial<PracticeRepository> = {}): PracticeRepository {
  return {
    getCategoryDescendantIds: vi.fn().mockResolvedValue(['cat-1', 'cat-child-1']),
    findEligibleExercises: vi.fn().mockResolvedValue([eligibleExercise]),
    findExerciseForPinning: vi.fn().mockResolvedValue(null),
    findPinnedVariation: vi.fn().mockResolvedValue(null),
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

  // ── Practice.snapshotTemplateName (ADR-0057) ─────────────────────────
  it('captures the template name as snapshotTemplateName at generation time', async () => {
    const template = { ...baseTemplate, name: 'Rutina de técnica' }
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(template) })
    const practiceRepo = makePracticeRepo()
    const uc = new GeneratePractice(tmplRepo, practiceRepo, makeScoring())
    await uc.execute('tmpl-1', 1)

    const created = (practiceRepo.create as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(created.snapshotTemplateName).toBe('Rutina de técnica')
  })

  // ── Pinned block (ADR-0035) ──────────────────────────────────────────
  const pinnedBlock = {
    ...baseBlock,
    mode: 'pinned' as const,
    categoryId: null,
    categoryName: null,
    exerciseId: 'ex-pinned',
    exerciseName: 'Calentamiento',
  }
  const pinnedTemplate = { ...baseTemplate, blocks: [pinnedBlock] }
  const pinnedExercise = {
    ...eligibleExercise,
    id: 'ex-pinned',
    name: 'Calentamiento',
    archived: false,
    categoryName: 'Técnica',
  }
  const createdArg = (repo: PracticeRepository) =>
    (repo.create as ReturnType<typeof vi.fn>).mock.calls[0][0]

  it('uses exact seconds for fixed-duration blocks', async () => {
    const fixedTemplate = {
      ...baseTemplate,
      blocks: [
        {
          ...baseBlock,
          durationMode: 'fixed' as const,
          durationPercent: null,
          durationSeconds: 150,
        },
      ],
    }
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(fixedTemplate) })
    const practiceRepo = makePracticeRepo()

    await new GeneratePractice(tmplRepo, practiceRepo, makeScoring()).execute('tmpl-1', 1)

    expect(createdArg(practiceRepo).plannedExercises[0].plannedDurationSeconds).toBe(150)
  })

  it('pinned block includes the exercise and bypasses the algorithm', async () => {
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(pinnedTemplate) })
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue(pinnedExercise),
    })
    const scoring = makeScoring()
    await new GeneratePractice(tmplRepo, practiceRepo, scoring).execute('tmpl-1', 1)

    expect(practiceRepo.findExerciseForPinning).toHaveBeenCalledWith('ex-pinned')
    expect(scoring.score).not.toHaveBeenCalled()
    const created = createdArg(practiceRepo)
    expect(created.plannedExercises).toHaveLength(1)
    expect(created.plannedExercises[0]).toMatchObject({
      exerciseId: 'ex-pinned',
      inclusionReasonKey: 'pinned',
      snapshotExerciseName: 'Calentamiento',
      snapshotCategoryName: 'Técnica',
    })
  })

  it('computes the guitar_pro public url in the snapshot payload from the raw filePath', async () => {
    const guitarProExercise = {
      ...pinnedExercise,
      type: 'guitar_pro',
      payload: {
        version: 1,
        filePath: '/app/uploads/exercises/ex-pinned/song.gp5',
        originalFilename: 'song.gp5',
        trackIndex: 2,
        artist: null,
      },
    }
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(pinnedTemplate) })
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue(guitarProExercise),
    })
    const storage = {
      uploadsRoot: '/app/uploads',
      save: vi.fn(),
      delete: vi.fn(),
      buildPublicUrl: vi.fn((filePath: string) => filePath.replace('/app/uploads', '/uploads')),
    }

    await new GeneratePractice(
      tmplRepo,
      practiceRepo,
      makeScoring(),
      3,
      undefined,
      storage,
    ).execute('tmpl-1', 1)

    expect(storage.buildPublicUrl).toHaveBeenCalledWith('/app/uploads/exercises/ex-pinned/song.gp5')
    const created = createdArg(practiceRepo)
    expect(created.plannedExercises[0].snapshotPayload).toEqual({
      version: 1,
      filePath: '/app/uploads/exercises/ex-pinned/song.gp5',
      originalFilename: 'song.gp5',
      trackIndex: 2,
      artist: null,
      url: '/uploads/exercises/ex-pinned/song.gp5',
    })
  })

  it('computes the looper public url on an uploaded Media Source in the snapshot payload', async () => {
    const looperExercise = {
      ...pinnedExercise,
      type: 'looper',
      payload: {
        version: 1,
        mediaSource: {
          origin: 'uploaded',
          mediaKind: 'audio',
          filePath: '/app/uploads/exercises/ex-pinned/riff.mp3',
        },
        segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
      },
    }
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(pinnedTemplate) })
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue(looperExercise),
    })
    const storage = {
      uploadsRoot: '/app/uploads',
      save: vi.fn(),
      delete: vi.fn(),
      buildPublicUrl: vi.fn((filePath: string) => filePath.replace('/app/uploads', '/uploads')),
    }

    await new GeneratePractice(
      tmplRepo,
      practiceRepo,
      makeScoring(),
      3,
      undefined,
      storage,
    ).execute('tmpl-1', 1)

    expect(storage.buildPublicUrl).toHaveBeenCalledWith('/app/uploads/exercises/ex-pinned/riff.mp3')
    const created = createdArg(practiceRepo)
    expect(created.plannedExercises[0].snapshotPayload).toEqual({
      version: 1,
      mediaSource: {
        origin: 'uploaded',
        mediaKind: 'audio',
        filePath: '/app/uploads/exercises/ex-pinned/riff.mp3',
        url: '/uploads/exercises/ex-pinned/riff.mp3',
      },
      segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
    })
  })

  it('leaves an external_url/youtube looper Media Source untouched (already has a usable url)', async () => {
    const looperExercise = {
      ...pinnedExercise,
      type: 'looper',
      payload: {
        version: 1,
        mediaSource: { origin: 'external_url', mediaKind: 'audio', url: 'https://host/riff.mp3' },
        segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
      },
    }
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(pinnedTemplate) })
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue(looperExercise),
    })
    const storage = {
      uploadsRoot: '/app/uploads',
      save: vi.fn(),
      delete: vi.fn(),
      buildPublicUrl: vi.fn(),
    }

    await new GeneratePractice(
      tmplRepo,
      practiceRepo,
      makeScoring(),
      3,
      undefined,
      storage,
    ).execute('tmpl-1', 1)

    expect(storage.buildPublicUrl).not.toHaveBeenCalled()
    const created = createdArg(practiceRepo)
    expect(created.plannedExercises[0].snapshotPayload).toEqual(looperExercise.payload)
  })

  it('skips an archived pinned exercise without aborting generation', async () => {
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(pinnedTemplate) })
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue({ ...pinnedExercise, archived: true }),
    })
    await new GeneratePractice(tmplRepo, practiceRepo, makeScoring()).execute('tmpl-1', 1)
    expect(practiceRepo.create).toHaveBeenCalledTimes(1)
    expect(createdArg(practiceRepo).plannedExercises).toHaveLength(0)
  })

  it('skips a temporarily blocked pinned exercise', async () => {
    const tmplRepo = makeTemplateRepo({ findById: vi.fn().mockResolvedValue(pinnedTemplate) })
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue({
        ...pinnedExercise,
        temporaryBlockUntil: new Date(Date.now() + 86_400_000),
      }),
    })
    await new GeneratePractice(tmplRepo, practiceRepo, makeScoring()).execute('tmpl-1', 1)
    expect(createdArg(practiceRepo).plannedExercises).toHaveLength(0)
  })
})

describe('GeneratePractice — pinned Variation (ADR-0075)', () => {
  const exercise = {
    ...eligibleExercise,
    bpm: 60,
    archived: false,
    categoryName: 'Técnica',
    // An accepted Variation exists, but only the prescribed one may be used.
    acceptedVariation: {
      id: 'var-other',
      name: 'Other',
      difficulty: 5,
      bpm: 200,
      metronomePresetId: 'preset-other',
    },
  }
  const pinnedBlock = (order: number, variationId: string | null) => ({
    ...baseBlock,
    id: `block-${order}`,
    mode: 'pinned' as const,
    categoryId: null,
    categoryName: null,
    exerciseId: 'ex-1',
    exerciseName: 'Escala mayor',
    variationId,
    durationPercent: 25,
    order,
  })

  async function generate(variationIds: (string | null)[], found: string[] = []) {
    const templateRepo = makeTemplateRepo({
      findById: vi.fn().mockResolvedValue({
        ...baseTemplate,
        blocks: variationIds.map((id, i) => pinnedBlock(i + 1, id)),
      }),
    })
    const practiceRepo = makePracticeRepo({
      findExerciseForPinning: vi.fn().mockResolvedValue(exercise),
      findPinnedVariation: vi
        .fn()
        .mockImplementation((_: string, id: string) =>
          Promise.resolve(
            found.includes(id)
              ? { id, name: `Name ${id}`, difficulty: 4, bpm: 90, metronomePresetId: `p-${id}` }
              : null,
          ),
        ),
    })
    await new GeneratePractice(templateRepo, practiceRepo, makeScoring()).execute('tmpl-1')
    return vi.mocked(practiceRepo.create).mock.calls[0]![0].plannedExercises
  }

  it('freezes the effective configuration of the prescribed Variation', async () => {
    const [planned] = await generate(['var-1'], ['var-1'])
    expect(planned).toMatchObject({
      variationId: 'var-1',
      snapshotVariationName: 'Name var-1',
      snapshotBpm: 90,
      snapshotDifficulty: 4,
      snapshotMetronomePresetId: 'p-var-1',
    })
  })

  it('uses the base Exercise when the block has no variationId', async () => {
    const [planned] = await generate([null])
    expect(planned).toMatchObject({
      variationId: null,
      snapshotVariationName: null,
      snapshotVariationBpm: null,
      snapshotBpm: 60,
      snapshotDifficulty: 3,
    })
  })

  it('skips a block whose Variation is no longer usable', async () => {
    const planned = await generate(['var-gone', null])
    expect(planned).toHaveLength(1)
    expect(planned[0]!.variationId).toBeNull()
  })

  it('keeps the block order for four Variations of the same Exercise', async () => {
    const ids = ['var-1', 'var-2', 'var-3', 'var-4']
    const planned = await generate(ids, ids)
    expect(planned.map((p) => p.variationId)).toEqual(ids)
    expect(planned.map((p) => p.order)).toEqual([1, 2, 3, 4])
  })
})

describe('buildSnapshotPayload — strumming pattern (ADR-0076)', () => {
  const patterns = {
    findById: vi.fn().mockImplementation((id: string) => Promise.resolve({ id, name: id })),
  } as unknown as StrummingPatternRepository
  const exercisePayload = { version: 2, strummingPatternId: 'pat-exercise' }
  const build = (variationPayload?: Record<string, unknown>) =>
    buildSnapshotPayload(
      'strumming',
      exercisePayload,
      { strummingPatternRepo: patterns },
      variationPayload,
    )

  it("copies the Exercise's pattern when the Variation has none", async () => {
    expect(await build({ version: 1 })).toEqual({
      version: 2,
      strummingPatternId: 'pat-exercise',
      strummingPattern: { id: 'pat-exercise', name: 'pat-exercise' },
    })
  })

  it("copies the Variation's pattern when it overrides it", async () => {
    expect(await build({ strummingPatternId: 'pat-variation' })).toMatchObject({
      strummingPattern: { id: 'pat-variation' },
    })
  })
})
