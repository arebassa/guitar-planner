import { describe, it, expect, vi } from 'vitest'
import { GetBlockWarnings } from '../application/usecases/GetBlockWarnings.js'
import type { TemplateRepository } from '../domain/ports/template.repository.js'
import type { PracticeTemplate } from '../domain/model/template.entity.js'
import type { VariationRepository } from '../domain/ports/variation.repository.js'

const noVariations = { findById: vi.fn().mockResolvedValue(null) } as unknown as VariationRepository

const pinnedBlock = {
  id: 'block-1',
  templateId: 'tmpl-1',
  mode: 'pinned' as const,
  categoryId: null,
  categoryName: null,
  exerciseId: 'ex-1',
  exerciseName: 'Calentamiento',
  variationId: null,
  variationName: null,
  durationMode: 'percent' as const,
  durationPercent: 100,
  durationSeconds: null,
  minExercises: 1,
  maxExercises: 1,
  inheritSubcategories: true,
  order: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const template: PracticeTemplate = {
  id: 'tmpl-1',
  source: 'user',
  name: 'T',
  description: null,
  totalDurationMinutes: 60,
  restBetweenExercises: true,
  restDurationSeconds: 30,
  longRestEveryNExercises: null,
  longRestDurationSeconds: null,
  preStartCountdownSeconds: 0,
  archived: false,
  blocks: [pinnedBlock],
  createdAt: new Date(),
  updatedAt: new Date(),
}

function makeRepo(overrides: Partial<TemplateRepository> = {}): TemplateRepository {
  return {
    findById: vi.fn().mockResolvedValue(template),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue(template),
    update: vi.fn().mockResolvedValue(template),
    archive: vi.fn().mockResolvedValue(template),
    delete: vi.fn(),
    hasAnyPractice: vi.fn().mockResolvedValue(false),
    isDefaultOptimalTemplate: vi.fn().mockResolvedValue(false),
    countEligibleExercises: vi.fn().mockResolvedValue(5),
    getPinnedExerciseStatus: vi.fn().mockResolvedValue(null),
    ...overrides,
  }
}

describe('GetBlockWarnings — pinned blocks (ADR-0035)', () => {
  it('warns when the pinned exercise is archived', async () => {
    const repo = makeRepo({
      getPinnedExerciseStatus: vi
        .fn()
        .mockResolvedValue({ name: 'Calentamiento', archived: true, temporaryBlockUntil: null }),
    })
    const warnings = await new GetBlockWarnings(repo, noVariations).execute('tmpl-1')
    expect(warnings).toEqual([
      {
        kind: 'pinned',
        blockId: 'block-1',
        exerciseId: 'ex-1',
        exerciseName: 'Calentamiento',
        reason: 'archived',
      },
    ])
  })

  it('warns when the pinned exercise is temporarily blocked', async () => {
    const repo = makeRepo({
      getPinnedExerciseStatus: vi.fn().mockResolvedValue({
        name: 'Calentamiento',
        archived: false,
        temporaryBlockUntil: new Date(Date.now() + 86_400_000),
      }),
    })
    const warnings = await new GetBlockWarnings(repo, noVariations).execute('tmpl-1')
    expect(warnings[0]).toMatchObject({ kind: 'pinned', reason: 'temporarily_blocked' })
  })

  it('emits no warning when the pinned exercise is available', async () => {
    const repo = makeRepo({
      getPinnedExerciseStatus: vi
        .fn()
        .mockResolvedValue({ name: 'Calentamiento', archived: false, temporaryBlockUntil: null }),
    })
    const warnings = await new GetBlockWarnings(repo, noVariations).execute('tmpl-1')
    expect(warnings).toHaveLength(0)
  })

  it('warns when the pinned Variation is no longer usable (ADR-0075)', async () => {
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue({
        ...template,
        blocks: [{ ...pinnedBlock, variationId: 'var-1' }],
      }),
      getPinnedExerciseStatus: vi
        .fn()
        .mockResolvedValue({ name: 'Calentamiento', archived: false, temporaryBlockUntil: null }),
    })
    const warnings = await new GetBlockWarnings(repo, noVariations).execute('tmpl-1')
    expect(warnings[0]).toMatchObject({ kind: 'pinned', reason: 'variation_unavailable' })
  })
})

describe('GetBlockWarnings — category blocks', () => {
  it('warns about an empty block even when its minimum is zero', async () => {
    const block = {
      ...pinnedBlock,
      mode: 'category' as const,
      exerciseId: null,
      categoryId: 'cat-1',
      categoryName: 'Técnica',
      minExercises: 0,
    }
    const repo = makeRepo({
      findById: vi.fn().mockResolvedValue({ ...template, blocks: [block] }),
      countEligibleExercises: vi.fn().mockResolvedValue(0),
    })
    const warnings = await new GetBlockWarnings(repo, noVariations).execute('tmpl-1')
    expect(warnings).toMatchObject([{ kind: 'category', eligibleCount: 0 }])
  })
})
