import { describe, it, expect, vi } from 'vitest'
import { CreateTemplate } from '../application/usecases/CreateTemplate.js'
import { ArchiveTemplate } from '../application/usecases/ArchiveTemplate.js'
import type { TemplateRepository } from '../domain/ports/template.repository.js'
import type { PracticeTemplate } from '../domain/model/template.entity.js'
import type { VariationRepository } from '../domain/ports/variation.repository.js'

const noVariations = { findById: vi.fn().mockResolvedValue(null) } as unknown as VariationRepository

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
  minExercises: 2,
  maxExercises: 5,
  inheritSubcategories: true,
  order: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const baseTemplate: PracticeTemplate = {
  id: 'tmpl-1',
  source: 'user',
  name: 'Rutina básica',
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

function makeRepo(overrides: Partial<TemplateRepository> = {}): TemplateRepository {
  return {
    findById: vi.fn().mockResolvedValue(baseTemplate),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue(baseTemplate),
    update: vi.fn().mockResolvedValue(baseTemplate),
    archive: vi.fn().mockResolvedValue({ ...baseTemplate, archived: true }),
    delete: vi.fn(),
    hasAnyPractice: vi.fn().mockResolvedValue(false),
    isDefaultOptimalTemplate: vi.fn().mockResolvedValue(false),
    countEligibleExercises: vi.fn().mockResolvedValue(3),
    getPinnedExerciseStatus: vi.fn().mockResolvedValue(null),
    ...overrides,
  }
}

describe('CreateTemplate', () => {
  it('creates a template when block percentages sum to 100', async () => {
    const repo = makeRepo()
    const uc = new CreateTemplate(repo, noVariations)
    await uc.execute({
      name: 'Rutina',
      totalDurationMinutes: 60,
      blocks: [
        { categoryId: 'cat-1', durationPercent: 60, minExercises: 2, maxExercises: 5, order: 1 },
        { categoryId: 'cat-2', durationPercent: 40, minExercises: 1, maxExercises: 3, order: 2 },
      ],
    })
    expect(repo.create).toHaveBeenCalledOnce()
  })

  it('throws 422 when block percentages do not sum to 100', async () => {
    const repo = makeRepo()
    const uc = new CreateTemplate(repo, noVariations)
    await expect(
      uc.execute({
        name: 'Rutina',
        totalDurationMinutes: 60,
        blocks: [
          { categoryId: 'cat-1', durationPercent: 60, minExercises: 2, maxExercises: 5, order: 1 },
          { categoryId: 'cat-2', durationPercent: 30, minExercises: 1, maxExercises: 3, order: 2 },
        ],
      }),
    ).rejects.toMatchObject({ status: 422, message: /sum to 100/ })
  })

  it('accepts fixed-duration blocks without an explicit total and derives persisted minutes', async () => {
    const repo = makeRepo()
    const uc = new CreateTemplate(repo, noVariations)

    await uc.execute({
      name: 'Rutina fija',
      totalDurationMinutes: null,
      blocks: [
        {
          categoryId: 'cat-1',
          durationMode: 'fixed',
          durationPercent: null,
          durationSeconds: 150,
          minExercises: 1,
          maxExercises: 1,
          order: 1,
        },
      ],
    })

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        totalDurationMinutes: 3,
        blocks: [
          expect.objectContaining({
            durationMode: 'fixed',
            durationPercent: null,
            durationSeconds: 150,
          }),
        ],
      }),
    )
  })

  it('throws 422 when no blocks provided', async () => {
    const repo = makeRepo()
    const uc = new CreateTemplate(repo, noVariations)
    await expect(
      uc.execute({ name: 'Rutina', totalDurationMinutes: 60, blocks: [] }),
    ).rejects.toMatchObject({ status: 422 })
  })

  it('throws when name is empty', async () => {
    const repo = makeRepo()
    const uc = new CreateTemplate(repo, noVariations)
    await expect(
      uc.execute({
        name: '   ',
        totalDurationMinutes: 60,
        blocks: [
          { categoryId: 'cat-1', durationPercent: 100, minExercises: 2, maxExercises: 5, order: 1 },
        ],
      }),
    ).rejects.toThrow('Template name cannot be empty')
  })

  it('defaults preStartCountdownSeconds to 0 when omitted', async () => {
    const repo = makeRepo()
    const uc = new CreateTemplate(repo, noVariations)
    await uc.execute({
      name: 'Rutina',
      totalDurationMinutes: 60,
      blocks: [
        { categoryId: 'cat-1', durationPercent: 100, minExercises: 2, maxExercises: 5, order: 1 },
      ],
    })
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ preStartCountdownSeconds: 0 }),
    )
  })

  it('persists an explicit preStartCountdownSeconds', async () => {
    const repo = makeRepo()
    const uc = new CreateTemplate(repo, noVariations)
    await uc.execute({
      name: 'Rutina',
      totalDurationMinutes: 60,
      preStartCountdownSeconds: 5,
      blocks: [
        { categoryId: 'cat-1', durationPercent: 100, minExercises: 2, maxExercises: 5, order: 1 },
      ],
    })
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ preStartCountdownSeconds: 5 }),
    )
  })

  it.each([-1, 11, 3.5])(
    'throws 422 when preStartCountdownSeconds is out of range (%s)',
    async (value) => {
      const repo = makeRepo()
      const uc = new CreateTemplate(repo, noVariations)
      await expect(
        uc.execute({
          name: 'Rutina',
          totalDurationMinutes: 60,
          preStartCountdownSeconds: value,
          blocks: [
            {
              categoryId: 'cat-1',
              durationPercent: 100,
              minExercises: 2,
              maxExercises: 5,
              order: 1,
            },
          ],
        }),
      ).rejects.toMatchObject({ status: 422 })
    },
  )
})

describe('ArchiveTemplate', () => {
  it('archives a template that is not set as default optimal', async () => {
    const repo = makeRepo({ isDefaultOptimalTemplate: vi.fn().mockResolvedValue(false) })
    const uc = new ArchiveTemplate(repo)
    const result = await uc.execute('tmpl-1')
    expect(result.archived).toBe(true)
  })

  it('throws 409 when template is set as default optimal', async () => {
    const repo = makeRepo({ isDefaultOptimalTemplate: vi.fn().mockResolvedValue(true) })
    const uc = new ArchiveTemplate(repo)
    await expect(uc.execute('tmpl-1')).rejects.toMatchObject({ status: 409 })
  })

  it('throws 404 when template not found', async () => {
    const repo = makeRepo({ findById: vi.fn().mockResolvedValue(null) })
    const uc = new ArchiveTemplate(repo)
    await expect(uc.execute('missing')).rejects.toMatchObject({ status: 404 })
  })
})

describe('CreateTemplate — pinned Variation (ADR-0075)', () => {
  const usable = { exerciseId: 'ex-1', state: 'accepted', archived: false }
  const variations = (found: unknown) =>
    ({ findById: vi.fn().mockResolvedValue(found) }) as unknown as VariationRepository
  const pinned = {
    mode: 'pinned' as const,
    exerciseId: 'ex-1',
    variationId: 'var-1',
    durationPercent: 100,
    minExercises: 1,
    maxExercises: 1,
    order: 1,
  }
  const input = { name: 'Rutina', totalDurationMinutes: 30, blocks: [pinned] }

  it('stores the variationId of an accepted Variation of the Exercise', async () => {
    const repo = makeRepo()
    await new CreateTemplate(repo, variations(usable)).execute(input)
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ blocks: [expect.objectContaining({ variationId: 'var-1' })] }),
    )
  })

  it.each([
    ['does not exist', null],
    ['belongs to another Exercise', { ...usable, exerciseId: 'ex-2' }],
    ['is not accepted', { ...usable, state: 'proposed' }],
    ['is archived', { ...usable, archived: true }],
  ])('throws 422 when the Variation %s', async (_, found) => {
    const repo = makeRepo()
    await expect(new CreateTemplate(repo, variations(found)).execute(input)).rejects.toMatchObject({
      status: 422,
    })
    expect(repo.create).not.toHaveBeenCalled()
  })

  it('throws 422 for a variationId on a category block', async () => {
    const block = { ...pinned, mode: 'category' as const, categoryId: 'cat-1' }
    await expect(
      new CreateTemplate(makeRepo(), variations(usable)).execute({ ...input, blocks: [block] }),
    ).rejects.toMatchObject({ status: 422 })
  })
})
