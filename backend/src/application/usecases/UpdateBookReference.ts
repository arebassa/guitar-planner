import type {
  BookReferenceRepository,
  UpdateBookReferenceData,
} from '../../domain/ports/book-reference.repository.port.js'
import type { BookReference } from '../../domain/model/book-reference.entity.js'

export class UpdateBookReference {
  constructor(private readonly repo: BookReferenceRepository) {}

  async execute(id: string, data: UpdateBookReferenceData): Promise<BookReference> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('BookReference not found'), { status: 404 })
    return this.repo.update(id, data)
  }
}
