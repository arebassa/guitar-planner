import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type {
  Scale,
  ScaleFingering,
  ChromaticRoot,
  ScaleType,
  ScalePosition,
} from '../domain/scale'

export interface CreateScaleInput {
  root: ChromaticRoot
  scaleType: ScaleType
}

export interface CreateScaleFingeringInput {
  label: string
  order: number
  startFret: number
  fretSpan?: number
  positions: ScalePosition[]
}

export interface DeleteScaleResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class ScaleService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/scales'

  async getAll(params?: { q?: string; root?: string[]; scaleType?: string[] }): Promise<Scale[]> {
    const p: Record<string, string | string[]> = {}
    if (params?.q) p['q'] = params.q
    if (params?.root?.length) p['root'] = params.root
    if (params?.scaleType?.length) p['scaleType'] = params.scaleType
    return firstValueFrom(this.http.get<Scale[]>(this.base, { params: p }))
  }

  async getById(id: string): Promise<Scale> {
    return firstValueFrom(this.http.get<Scale>(`${this.base}/${id}`))
  }

  async create(data: CreateScaleInput): Promise<Scale> {
    return firstValueFrom(this.http.post<Scale>(this.base, data))
  }

  async update(id: string, data: Partial<CreateScaleInput>): Promise<Scale> {
    return firstValueFrom(this.http.patch<Scale>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteScaleResult> {
    return firstValueFrom(this.http.delete<DeleteScaleResult>(`${this.base}/${id}`))
  }

  async addFingering(scaleId: string, data: CreateScaleFingeringInput): Promise<ScaleFingering> {
    return firstValueFrom(
      this.http.post<ScaleFingering>(`${this.base}/${scaleId}/fingerings`, data),
    )
  }

  async updateFingering(
    scaleId: string,
    fingeringId: string,
    data: Partial<CreateScaleFingeringInput>,
  ): Promise<ScaleFingering> {
    return firstValueFrom(
      this.http.patch<ScaleFingering>(`${this.base}/${scaleId}/fingerings/${fingeringId}`, data),
    )
  }

  async deleteFingering(scaleId: string, fingeringId: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.base}/${scaleId}/fingerings/${fingeringId}`))
  }

  async reorderFingerings(scaleId: string, orderedIds: string[]): Promise<void> {
    await firstValueFrom(
      this.http.patch(`${this.base}/${scaleId}/fingerings/reorder`, { orderedIds }),
    )
  }
}
