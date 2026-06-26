import type { BookReferenceRepository } from '../../domain/ports/book-reference.repository.port.js'
import type { BookReference } from '../../domain/model/book-reference.entity.js'

export class GetBookReferences {
  constructor(private readonly repo: BookReferenceRepository) {}

  async execute(exerciseId: string): Promise<BookReference[]> {
    return this.repo.findByExercise(exerciseId)
  }
}
