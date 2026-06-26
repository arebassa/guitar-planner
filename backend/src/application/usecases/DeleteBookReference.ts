import type { BookReferenceRepository } from '../../domain/ports/book-reference.repository.port.js'

export class DeleteBookReference {
  constructor(private readonly repo: BookReferenceRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('BookReference not found'), { status: 404 })
    return this.repo.delete(id)
  }
}
