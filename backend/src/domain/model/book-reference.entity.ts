export interface BookReference {
  readonly id: string
  readonly exerciseId: string
  readonly bookId: string
  readonly bookTitle: string
  readonly pages: string | null
  readonly notes: string | null
  readonly createdAt: Date
  readonly updatedAt: Date
}
