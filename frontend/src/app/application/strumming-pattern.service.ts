import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { StrummingPattern, PatternCell } from '../domain/strumming-pattern'

export interface CreateStrummingPatternInput {
  name: string
  timeSignature: string
  subdivision: string
  bars: number
  generationMode: string
  pattern: PatternCell[]
  randomConstraints?: Record<string, unknown> | null
}

@Injectable({ providedIn: 'root' })
export class StrummingPatternService {
  private readonly http = inject(HttpClient)
  private readonly base = '/api/library/strumming-patterns'

  async getAll(): Promise<StrummingPattern[]> {
    return firstValueFrom(this.http.get<StrummingPattern[]>(this.base))
  }

  async getById(id: string): Promise<StrummingPattern> {
    return firstValueFrom(this.http.get<StrummingPattern>(`${this.base}/${id}`))
  }

  async create(data: CreateStrummingPatternInput): Promise<StrummingPattern> {
    return firstValueFrom(this.http.post<StrummingPattern>(this.base, data))
  }

  async update(id: string, data: Partial<CreateStrummingPatternInput>): Promise<StrummingPattern> {
    return firstValueFrom(this.http.put<StrummingPattern>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`${this.base}/${id}`))
  }
}
