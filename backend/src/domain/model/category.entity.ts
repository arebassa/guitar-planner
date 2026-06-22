import { CATEGORY_TYPE, type CategoryType } from './category-type.js'

export interface Category {
  readonly id: string
  readonly name: string
  readonly type: CategoryType
  readonly parentId: string | null
  readonly archived: boolean
  readonly exerciseCount: number
  readonly createdAt: Date
  readonly updatedAt: Date
}

export function validateCategory(name: string, type: string): void {
  if (!name.trim()) throw new Error('Category name cannot be empty')
  if (!Object.values(CATEGORY_TYPE).includes(type as CategoryType)) {
    throw new Error(`Invalid category type: ${type}`)
  }
}
