import type { Category } from '../../domain/model/category.entity.js'
import type { CategoryRepository } from '../../domain/ports/category.repository.js'

export class ArchiveCategory {
  constructor(private readonly repo: CategoryRepository) {}

  async execute(id: string): Promise<Category> {
    const category = await this.repo.findById(id)
    if (!category) throw new Error('Category not found')
    return this.repo.archive(id)
  }
}
