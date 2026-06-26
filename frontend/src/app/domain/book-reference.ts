export interface BookReference {
  id: string
  exerciseId: string
  bookId: string
  bookTitle: string
  pages: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface ExerciseReferenceRow {
  exerciseId: string
  exerciseName: string
  pages: string | null
}
