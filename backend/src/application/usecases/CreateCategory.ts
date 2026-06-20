import { randomUUID } from 'crypto'
import { validateCategory } from '../../domain/model/category.entity.js'
import type { Category } from '../../domain/model/category.entity.js'
import type { CategoryType } from '../../domain/model/category-type.js'
import type { CategoryRepository } from '../../domain/ports/category.repository.js'

export interface CreateCategoryInput {
  name: string
  type: CategoryType
  parentId: string | null
}

export class CreateCategory {
  constructor(private readonly repo: CategoryRepository) {}

  async execute(input: CreateCategoryInput): Promise<Category> {
    validateCategory(input.name, input.type)

    if (input.parentId !== null) {
      const existing = await this.repo.findAll()
      const parentExists = existing.some((c) => c.id === input.parentId)
      if (!parentExists) throw new Error('Parent category not found')
    }

    return this.repo.create({
      id: randomUUID(),
      name: input.name.trim(),
      type: input.type,
      parentId: input.parentId,
    })
  }
}
