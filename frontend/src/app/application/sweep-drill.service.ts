import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { SweepDrill, SweepTimer } from '../domain/sweep-drill'
import type { ChromaticNote } from '../domain/fretboard-drill'

export interface CreateSweepDrillInput {
  name: string
  allowedNotes: ChromaticNote[]
  strings: number[]
  fretFrom: number
  fretTo: number
  timer: SweepTimer
  noteCount: number | null
}

export interface DeleteSweepDrillResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class SweepDrillService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/sweep-drills'

  async getAll(q?: string): Promise<SweepDrill[]> {
    const params: Record<string, string> = {}
    if (q) params['q'] = q
    return firstValueFrom(this.http.get<SweepDrill[]>(this.base, { params }))
  }

  async getById(id: string): Promise<SweepDrill> {
    return firstValueFrom(this.http.get<SweepDrill>(`${this.base}/${id}`))
  }

  async create(data: CreateSweepDrillInput): Promise<SweepDrill> {
    return firstValueFrom(this.http.post<SweepDrill>(this.base, data))
  }

  async update(id: string, data: Partial<CreateSweepDrillInput>): Promise<SweepDrill> {
    return firstValueFrom(this.http.put<SweepDrill>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteSweepDrillResult> {
    return firstValueFrom(this.http.delete<DeleteSweepDrillResult>(`${this.base}/${id}`))
  }
}
