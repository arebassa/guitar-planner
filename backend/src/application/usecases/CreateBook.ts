import type { BookRepository, CreateBookData } from '../../domain/ports/book.repository.port.js'
import type { Book } from '../../domain/model/book.entity.js'

export class CreateBook {
  constructor(private readonly repo: BookRepository) {}

  async execute(data: CreateBookData): Promise<Book> {
    if (!data.title?.trim()) {
      throw Object.assign(new Error('Book title is required'), { status: 400 })
    }
    return this.repo.create({ ...data, title: data.title.trim() })
  }
}
