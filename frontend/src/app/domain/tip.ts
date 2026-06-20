export interface Tip {
  id: string
  content: string
  categoryId: string | null
  weight: number
  timesShown: number
  lastShown: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}
