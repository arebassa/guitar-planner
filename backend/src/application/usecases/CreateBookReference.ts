import type {
  BookReferenceRepository,
  CreateBookReferenceData,
} from '../../domain/ports/book-reference.repository.port.js'
import type { BookRepository } from '../../domain/ports/book.repository.port.js'
import type { BookReference } from '../../domain/model/book-reference.entity.js'

export class CreateBookReference {
  constructor(
    private readonly repo: BookReferenceRepository,
    private readonly bookRepo: BookRepository,
  ) {}

  async execute(data: CreateBookReferenceData): Promise<BookReference> {
    const book = await this.bookRepo.findById(data.bookId)
    if (!book) throw Object.assign(new Error('Book not found'), { status: 404 })
    return this.repo.create(data)
  }
}
