export interface Tip {
  readonly id: string
  readonly content: string
  readonly categoryId: string | null
  readonly weight: number
  readonly timesShown: number
  readonly lastShown: Date | null
  readonly active: boolean
  readonly createdAt: Date
  readonly updatedAt: Date
}
