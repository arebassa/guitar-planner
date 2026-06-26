import type {
  BookReferenceRepository,
  ExerciseReferenceRow,
} from '../../domain/ports/book-reference.repository.port.js'

export class GetBookExercises {
  constructor(private readonly repo: BookReferenceRepository) {}

  async execute(bookId: string): Promise<ExerciseReferenceRow[]> {
    return this.repo.findByBook(bookId)
  }
}
