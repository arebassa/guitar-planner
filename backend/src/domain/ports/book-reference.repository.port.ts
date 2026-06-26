import type { BookReference } from '../model/book-reference.entity.js'

export interface CreateBookReferenceData {
  exerciseId: string
  bookId: string
  pages?: string | null
  notes?: string | null
}

export interface UpdateBookReferenceData {
  pages?: string | null
  notes?: string | null
}

export interface ExerciseReferenceRow {
  exerciseId: string
  exerciseName: string
  pages: string | null
}

export interface BookReferenceRepository {
  create(data: CreateBookReferenceData): Promise<BookReference>
  findByExercise(exerciseId: string): Promise<BookReference[]>
  findByBook(bookId: string): Promise<ExerciseReferenceRow[]>
  findById(id: string): Promise<BookReference | null>
  update(id: string, data: UpdateBookReferenceData): Promise<BookReference>
  delete(id: string): Promise<void>
}
