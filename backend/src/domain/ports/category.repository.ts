import type { Category } from '../model/category.entity.js'
import type { CategoryType } from '../model/category-type.js'

export interface CreateCategoryData {
  id: string
  name: string
  type: CategoryType
  parentId: string | null
}

export interface UpdateCategoryData {
  name?: string
  type?: CategoryType
  parentId?: string | null
}

export interface CategoryRepository {
  findById(id: string): Promise<Category | null>
  findAll(includeArchived?: boolean): Promise<ReadonlyArray<Category>>
  create(data: CreateCategoryData): Promise<Category>
  update(id: string, data: UpdateCategoryData): Promise<Category>
  archive(id: string): Promise<Category>
  delete(id: string): Promise<void>
  hasTaggedExercises(id: string): Promise<boolean>
  hasChildCategories(id: string): Promise<boolean>
  hasBlocks(id: string): Promise<boolean>
}
