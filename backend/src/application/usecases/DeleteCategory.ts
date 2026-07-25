import type { CategoryRepository } from '../../domain/ports/category.repository.js'

export class DeleteCategory {
  constructor(private readonly repo: CategoryRepository) {}

  async execute(id: string): Promise<void> {
    const category = await this.repo.findById(id)
    if (!category) throw new Error('Category not found')

    const codes: string[] = []
    if (await this.repo.hasTaggedExercises(id)) codes.push('has_tagged_exercises')
    if (await this.repo.hasChildCategories(id)) codes.push('has_child_categories')
    if (await this.repo.hasBlocks(id)) codes.push('has_blocks')

    if (codes.length > 0) {
      throw Object.assign(new Error('Cannot delete: category is in use'), {
        status: 409,
        codes,
      })
    }

    await this.repo.delete(id)
  }
}
