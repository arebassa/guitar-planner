import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type {
  SpiderwalkDrill,
  SpiderwalkStep,
  ExecutionTechnique,
} from '../domain/spiderwalk-drill'

export interface CreateSpiderwalkDrillInput {
  name: string
  defaultTechnique: ExecutionTechnique
  steps: SpiderwalkStep[]
}

export interface DeleteSpiderwalkDrillResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class SpiderwalkDrillService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/spiderwalk-drills'

  async getAll(q?: string): Promise<SpiderwalkDrill[]> {
    const params: Record<string, string> = {}
    if (q) params['q'] = q
    return firstValueFrom(this.http.get<SpiderwalkDrill[]>(this.base, { params }))
  }

  async getById(id: string): Promise<SpiderwalkDrill> {
    return firstValueFrom(this.http.get<SpiderwalkDrill>(`${this.base}/${id}`))
  }

  async create(data: CreateSpiderwalkDrillInput): Promise<SpiderwalkDrill> {
    return firstValueFrom(this.http.post<SpiderwalkDrill>(this.base, data))
  }

  async update(id: string, data: Partial<CreateSpiderwalkDrillInput>): Promise<SpiderwalkDrill> {
    return firstValueFrom(this.http.put<SpiderwalkDrill>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteSpiderwalkDrillResult> {
    return firstValueFrom(this.http.delete<DeleteSpiderwalkDrillResult>(`${this.base}/${id}`))
  }
}
