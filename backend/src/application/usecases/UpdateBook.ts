import type { BookRepository, UpdateBookData } from '../../domain/ports/book.repository.port.js'
import type { Book } from '../../domain/model/book.entity.js'

export class UpdateBook {
  constructor(private readonly repo: BookRepository) {}

  async execute(id: string, data: UpdateBookData): Promise<Book> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Book not found'), { status: 404 })
    if (data.title !== undefined && !data.title.trim()) {
      throw Object.assign(new Error('Book title is required'), { status: 400 })
    }
    return this.repo.update(id, data)
  }
}
