import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { ChordProgression, ChordRef } from '../domain/chord-progression'

export interface CreateChordProgressionInput {
  name: string
  chords: ChordRef[]
  key?: string | null
}

export interface DeleteChordProgressionResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class ChordProgressionService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/chord-progressions'

  async getAll(): Promise<ChordProgression[]> {
    return firstValueFrom(this.http.get<ChordProgression[]>(this.base))
  }

  async getById(id: string): Promise<ChordProgression> {
    return firstValueFrom(this.http.get<ChordProgression>(`${this.base}/${id}`))
  }

  async create(data: CreateChordProgressionInput): Promise<ChordProgression> {
    return firstValueFrom(this.http.post<ChordProgression>(this.base, data))
  }

  async update(id: string, data: Partial<CreateChordProgressionInput>): Promise<ChordProgression> {
    return firstValueFrom(this.http.put<ChordProgression>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteChordProgressionResult> {
    return firstValueFrom(this.http.delete<DeleteChordProgressionResult>(`${this.base}/${id}`))
  }
}
