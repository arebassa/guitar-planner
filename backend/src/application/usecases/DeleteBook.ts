import type { BookRepository } from '../../domain/ports/book.repository.port.js'

export interface DeleteBookResult {
  referencingExercises: number
}

export class DeleteBook {
  constructor(private readonly repo: BookRepository) {}

  async execute(id: string): Promise<DeleteBookResult> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Book not found'), { status: 404 })
    const referencingExercises = await this.repo.countReferencingExercises(id)
    await this.repo.delete(id)
    return { referencingExercises }
  }
}
