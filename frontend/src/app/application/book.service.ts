import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Book, CreateBookPayload, UpdateBookPayload } from '../domain/book.js'

@Injectable({ providedIn: 'root' })
export class BookService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/books'

  async getAll(query?: string, categoryIds?: string[]): Promise<Book[]> {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (categoryIds?.length) params.set('categoryIds', categoryIds.join(','))
    const qs = params.toString()
    return firstValueFrom(this.http.get<Book[]>(qs ? `${this.base}?${qs}` : this.base))
  }

  async getById(id: string): Promise<Book> {
    return firstValueFrom(this.http.get<Book>(`${this.base}/${id}`))
  }

  async create(payload: CreateBookPayload): Promise<Book> {
    return firstValueFrom(this.http.post<Book>(this.base, payload))
  }

  async update(id: string, payload: UpdateBookPayload): Promise<Book> {
    return firstValueFrom(this.http.patch<Book>(`${this.base}/${id}`, payload))
  }

  async delete(id: string): Promise<{ referencingExercises: number }> {
    return firstValueFrom(this.http.delete<{ referencingExercises: number }>(`${this.base}/${id}`))
  }

  async uploadCover(id: string, file: File): Promise<Book> {
    const form = new FormData()
    form.append('file', file)
    return firstValueFrom(this.http.post<Book>(`${this.base}/${id}/cover`, form))
  }
}
