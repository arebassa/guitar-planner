export interface Book {
  id: string
  title: string
  author: string | null
  publisher: string | null
  year: number | null
  edition: string | null
  isbn: string | null
  url: string | null
  notes: string | null
  coverImagePath: string | null
  coverUrl: string | null
  categoryIds: string[]
  createdAt: string
  updatedAt: string
}

export interface CreateBookPayload {
  title: string
  author?: string | null
  publisher?: string | null
  year?: number | null
  edition?: string | null
  isbn?: string | null
  url?: string | null
  notes?: string | null
  categoryIds?: string[]
}

export interface UpdateBookPayload {
  title?: string
  author?: string | null
  publisher?: string | null
  year?: number | null
  edition?: string | null
  isbn?: string | null
  url?: string | null
  notes?: string | null
  categoryIds?: string[]
}
