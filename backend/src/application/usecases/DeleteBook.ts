import type { BookRepository } from '../../domain/ports/book.repository.port.js'

export class DeleteBook {
  constructor(private readonly repo: BookRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id)
    if (!existing) throw Object.assign(new Error('Book not found'), { status: 404 })
    const affectedExercises = await this.repo.countReferencingExercises(id)
    if (affectedExercises > 0) {
      throw Object.assign(
        new Error(`Cannot delete: referenced by ${affectedExercises} exercise(s)`),
        { status: 409, affectedExercises },
      )
    }
    await this.repo.delete(id)
  }
}
