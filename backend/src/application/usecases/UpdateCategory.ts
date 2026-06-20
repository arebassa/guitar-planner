import { validateCategory } from '../../domain/model/category.entity.js'
import type { Category } from '../../domain/model/category.entity.js'
import type { CategoryType } from '../../domain/model/category-type.js'
import type { CategoryRepository } from '../../domain/ports/category.repository.js'
import { wouldCreateCycle } from '../../domain/services/cycle-detection.service.js'

export interface UpdateCategoryInput {
  name?: string
  type?: CategoryType
  parentId?: string | null
}

export class UpdateCategory {
  constructor(private readonly repo: CategoryRepository) {}

  async execute(id: string, input: UpdateCategoryInput): Promise<Category> {
    if (input.name !== undefined) validateCategory(input.name, input.type ?? 'exercise')

    if (input.parentId !== undefined) {
      const all = await this.repo.findAll(true)
      if (wouldCreateCycle(id, input.parentId, all)) {
        throw Object.assign(new Error('Setting this parent would create a cycle'), { status: 422 })
      }
      if (input.parentId !== null) {
        const parentExists = all.some((c) => c.id === input.parentId)
        if (!parentExists) throw new Error('Parent category not found')
      }
    }

    return this.repo.update(id, input)
  }
}
