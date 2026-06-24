import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Chord, CreateChordPayload, UpdateChordPayload } from '../domain/chord.js'

@Injectable({ providedIn: 'root' })
export class ChordService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/chords'

  async search(query: string): Promise<Chord[]> {
    const url = query ? `${this.base}?q=${encodeURIComponent(query)}` : this.base
    return firstValueFrom(this.http.get<Chord[]>(url))
  }

  async create(payload: CreateChordPayload): Promise<Chord> {
    return firstValueFrom(this.http.post<Chord>(this.base, payload))
  }

  async update(id: string, payload: UpdateChordPayload): Promise<Chord> {
    return firstValueFrom(this.http.put<Chord>(`${this.base}/${id}`, payload))
  }

  async getById(id: string): Promise<Chord> {
    return firstValueFrom(this.http.get<Chord>(`${this.base}/${id}`))
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.base}/${id}`))
  }

  async getTags(): Promise<string[]> {
    return firstValueFrom(this.http.get<string[]>(`${this.base}/tags`))
  }
}
