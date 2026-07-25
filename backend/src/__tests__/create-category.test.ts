import { describe, it, expect, vi } from 'vitest'
import { CreateCategory } from '../application/usecases/CreateCategory.js'
import type { CategoryRepository } from '../domain/ports/category.repository.js'
import type { Category } from '../domain/model/category.entity.js'

function makeRepo(overrides: Partial<CategoryRepository> = {}): CategoryRepository {
  return {
    findById: vi.fn(),
    findAll: vi.fn(async () => []),
    create: vi.fn(
      async (data) =>
        ({
          id: data.id,
          name: data.name,
          type: data.type,
          parentId: data.parentId,
          archived: false,
          exerciseCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }) as Category,
    ),
    update: vi.fn(),
    archive: vi.fn(),
    delete: vi.fn(),
    hasTaggedExercises: vi.fn(async () => false),
    hasChildCategories: vi.fn(async () => false),
    hasBlocks: vi.fn(async () => false),
    ...overrides,
  }
}

describe('CreateCategory', () => {
  it('creates a root category and returns it', async () => {
    const repo = makeRepo()
    const useCase = new CreateCategory(repo)

    const result = await useCase.execute({ name: 'Técnica', type: 'exercise', parentId: null })

    expect(repo.create).toHaveBeenCalledOnce()
    expect(result.name).toBe('Técnica')
    expect(result.type).toBe('exercise')
    expect(result.parentId).toBeNull()
    expect(result.archived).toBe(false)
  })

  it('creates a child category under an existing parent', async () => {
    const parent: Category = {
      id: 'parent-id',
      name: 'Parent',
      type: 'exercise',
      parentId: null,
      archived: false,
      exerciseCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    const repo = makeRepo({
      findAll: vi.fn(async () => [parent]),
    })
    const useCase = new CreateCategory(repo)

    const result = await useCase.execute({ name: 'Child', type: 'exercise', parentId: 'parent-id' })

    expect(result.parentId).toBe('parent-id')
  })

  it('throws when name is empty', async () => {
    const repo = makeRepo()
    const useCase = new CreateCategory(repo)

    await expect(useCase.execute({ name: '  ', type: 'exercise', parentId: null })).rejects.toThrow(
      'Category name cannot be empty',
    )
  })

  it('throws when parentId does not exist', async () => {
    const repo = makeRepo({ findAll: vi.fn(async () => []) })
    const useCase = new CreateCategory(repo)

    await expect(
      useCase.execute({ name: 'Child', type: 'exercise', parentId: 'nonexistent' }),
    ).rejects.toThrow('Parent category not found')
  })
})
