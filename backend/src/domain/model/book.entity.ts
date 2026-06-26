export interface Book {
  readonly id: string
  readonly title: string
  readonly author: string | null
  readonly publisher: string | null
  readonly year: number | null
  readonly edition: string | null
  readonly isbn: string | null
  readonly url: string | null
  readonly notes: string | null
  readonly coverImagePath: string | null
  readonly categoryIds: string[]
  readonly createdAt: Date
  readonly updatedAt: Date
}
