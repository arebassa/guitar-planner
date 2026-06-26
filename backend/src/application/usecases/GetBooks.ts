import type { BookRepository } from '../../domain/ports/book.repository.port.js'
import type { Book } from '../../domain/model/book.entity.js'

export class GetBooks {
  constructor(private readonly repo: BookRepository) {}

  async execute(query?: string, categoryIds?: string[]): Promise<Book[]> {
    return this.repo.findAll(query, categoryIds)
  }
}
