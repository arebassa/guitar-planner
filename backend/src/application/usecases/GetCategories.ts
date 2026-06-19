import type { Category } from '../../domain/model/category.entity.js'
import type { CategoryRepository } from '../../domain/ports/category.repository.js'

export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[]
}

export class GetCategories {
  constructor(private readonly repo: CategoryRepository) {}

  async execute(includeArchived = false): Promise<CategoryTreeNode[]> {
    const flat = await this.repo.findAll(includeArchived)
    return buildTree(flat, null)
  }
}

function buildTree(
  flat: ReadonlyArray<Category>,
  parentId: string | null,
): CategoryTreeNode[] {
  return flat
    .filter(c => c.parentId === parentId)
    .map(c => ({ ...c, children: buildTree(flat, c.id) }))
}
