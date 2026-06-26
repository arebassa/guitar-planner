import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { BookReference, ExerciseReferenceRow } from '../domain/book-reference.js'

@Injectable({ providedIn: 'root' })
export class BookReferenceService {
  private readonly http = inject(HttpClient)

  async getByExercise(exerciseId: string): Promise<BookReference[]> {
    return firstValueFrom(
      this.http.get<BookReference[]>(`/exercises/${exerciseId}/book-references`),
    )
  }

  async getByBook(bookId: string): Promise<ExerciseReferenceRow[]> {
    return firstValueFrom(
      this.http.get<ExerciseReferenceRow[]>(`/library/books/${bookId}/exercises`),
    )
  }

  async create(
    exerciseId: string,
    data: { bookId: string; pages?: string | null; notes?: string | null },
  ): Promise<BookReference> {
    return firstValueFrom(
      this.http.post<BookReference>(`/exercises/${exerciseId}/book-references`, data),
    )
  }

  async update(
    exerciseId: string,
    refId: string,
    data: { pages?: string | null; notes?: string | null },
  ): Promise<BookReference> {
    return firstValueFrom(
      this.http.patch<BookReference>(`/exercises/${exerciseId}/book-references/${refId}`, data),
    )
  }

  async delete(exerciseId: string, refId: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(`/exercises/${exerciseId}/book-references/${refId}`),
    )
  }
}
