export type CategoryType = 'exercise' | 'tip' | 'shared'

export interface Category {
  id: string
  name: string
  type: CategoryType
  parentId: string | null
  archived: boolean
  createdAt: string
  updatedAt: string
}

export interface CategoryTreeNode extends Category {
  exerciseCount: number
  children: CategoryTreeNode[]
}
