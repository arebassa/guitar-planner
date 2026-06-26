import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { ScaleType, ScaleTypeWithCount } from '../domain/scale'

export interface CreateScaleTypeInput {
  name: string
  intervals: number[]
}

export interface DeleteScaleTypeResult {
  deleted: boolean
}

@Injectable({ providedIn: 'root' })
export class ScaleTypeService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/scale-types'

  async getAll(params?: { q?: string }): Promise<ScaleTypeWithCount[]> {
    const p: Record<string, string> = {}
    if (params?.q) p['q'] = params.q
    return firstValueFrom(this.http.get<ScaleTypeWithCount[]>(this.base, { params: p }))
  }

  async getById(id: string): Promise<ScaleTypeWithCount> {
    return firstValueFrom(this.http.get<ScaleTypeWithCount>(`${this.base}/${id}`))
  }

  async create(data: CreateScaleTypeInput): Promise<ScaleType> {
    return firstValueFrom(this.http.post<ScaleType>(this.base, data))
  }

  async update(id: string, data: Partial<CreateScaleTypeInput>): Promise<ScaleType> {
    return firstValueFrom(this.http.patch<ScaleType>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteScaleTypeResult> {
    return firstValueFrom(this.http.delete<DeleteScaleTypeResult>(`${this.base}/${id}`))
  }
}
