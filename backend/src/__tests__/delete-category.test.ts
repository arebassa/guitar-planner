import { describe, it, expect, vi } from 'vitest'
import { DeleteCategory } from '../application/usecases/DeleteCategory.js'
import type { CategoryRepository } from '../domain/ports/category.repository.js'
import type { Category } from '../domain/model/category.entity.js'

const baseCategory: Category = {
  id: 'cat-1',
  name: 'Técnica',
  type: 'exercise',
  parentId: null,
  archived: false,
  exerciseCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
}

function makeRepo(overrides: Partial<CategoryRepository> = {}): CategoryRepository {
  return {
    findById: vi.fn(async () => baseCategory),
    findAll: vi.fn(async () => []),
    create: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
    delete: vi.fn(),
    hasTaggedExercises: vi.fn(async () => false),
    hasChildCategories: vi.fn(async () => false),
    hasBlocks: vi.fn(async () => false),
    ...overrides,
  }
}

describe('DeleteCategory', () => {
  it('deletes the category when none of the 3 conditions apply', async () => {
    const repo = makeRepo()
    await new DeleteCategory(repo).execute('cat-1')
    expect(repo.delete).toHaveBeenCalledWith('cat-1')
  })

  it('throws when category not found', async () => {
    const repo = makeRepo({ findById: vi.fn(async () => null) })
    await expect(new DeleteCategory(repo).execute('missing')).rejects.toThrow('not found')
  })

  it('throws 409 with a single code when only tagged exercises block it', async () => {
    const repo = makeRepo({ hasTaggedExercises: vi.fn(async () => true) })
    await expect(new DeleteCategory(repo).execute('cat-1')).rejects.toMatchObject({
      status: 409,
      codes: ['has_tagged_exercises'],
    })
    expect(repo.delete).not.toHaveBeenCalled()
  })

  it('throws 409 with all applicable codes when multiple conditions block it', async () => {
    const repo = makeRepo({
      hasTaggedExercises: vi.fn(async () => true),
      hasChildCategories: vi.fn(async () => true),
      hasBlocks: vi.fn(async () => true),
    })
    await expect(new DeleteCategory(repo).execute('cat-1')).rejects.toMatchObject({
      status: 409,
      codes: ['has_tagged_exercises', 'has_child_categories', 'has_blocks'],
    })
  })
})
