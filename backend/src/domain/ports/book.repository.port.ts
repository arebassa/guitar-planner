import type { Book } from '../model/book.entity.js'

export interface CreateBookData {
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

export interface UpdateBookData {
  title?: string
  author?: string | null
  publisher?: string | null
  year?: number | null
  edition?: string | null
  isbn?: string | null
  url?: string | null
  notes?: string | null
  coverImagePath?: string | null
  categoryIds?: string[]
}

export interface BookRepository {
  create(data: CreateBookData): Promise<Book>
  findAll(query?: string, categoryIds?: string[]): Promise<Book[]>
  findById(id: string): Promise<Book | null>
  update(id: string, data: UpdateBookData): Promise<Book>
  delete(id: string): Promise<void>
  countReferencingExercises(id: string): Promise<number>
}
