import type { BookRepository } from '../../domain/ports/book.repository.port.js'
import type { Book } from '../../domain/model/book.entity.js'

export class GetBook {
  constructor(private readonly repo: BookRepository) {}

  async execute(id: string): Promise<Book> {
    const book = await this.repo.findById(id)
    if (!book) throw Object.assign(new Error('Book not found'), { status: 404 })
    return book
  }
}
