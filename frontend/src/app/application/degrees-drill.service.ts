import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { DegreesDrill, AdvanceMode } from '../domain/degrees-drill'

export interface CreateDegreesDrillInput {
  name: string
  scaleId: string
  selectedDegrees: number[]
  sequenceLength: number
  advanceMode: AdvanceMode
  beatsPerChord: number
}

export interface DeleteDegreesDrillResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class DegreesDrillService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/degrees-drills'

  async getAll(q?: string): Promise<DegreesDrill[]> {
    const params: Record<string, string> = {}
    if (q) params['q'] = q
    return firstValueFrom(this.http.get<DegreesDrill[]>(this.base, { params }))
  }

  async getById(id: string): Promise<DegreesDrill> {
    return firstValueFrom(this.http.get<DegreesDrill>(`${this.base}/${id}`))
  }

  async create(data: CreateDegreesDrillInput): Promise<DegreesDrill> {
    return firstValueFrom(this.http.post<DegreesDrill>(this.base, data))
  }

  async update(id: string, data: Partial<CreateDegreesDrillInput>): Promise<DegreesDrill> {
    return firstValueFrom(this.http.put<DegreesDrill>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteDegreesDrillResult> {
    return firstValueFrom(this.http.delete<DeleteDegreesDrillResult>(`${this.base}/${id}`))
  }
}
