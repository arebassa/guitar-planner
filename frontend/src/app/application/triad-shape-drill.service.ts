import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { ChromaticNote } from '../domain/fretboard-drill'
import type { TriadInversion, TriadQuality, TriadStringSet } from '../domain/triad-shape'
import type { TriadShapeDrill, TriadShapeDrillTimer } from '../domain/triad-shape-drill'

export interface CreateTriadShapeDrillInput {
  name: string
  roots: ChromaticNote[]
  qualities: TriadQuality[]
  stringSets: TriadStringSet[]
  inversions: TriadInversion[]
  fretFrom: number
  fretTo: number
  timer: TriadShapeDrillTimer
}

export interface DeleteTriadShapeDrillResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class TriadShapeDrillService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/triad-shape-drills'

  async getAll(q?: string): Promise<TriadShapeDrill[]> {
    const params: Record<string, string> = {}
    if (q) params['q'] = q
    return firstValueFrom(this.http.get<TriadShapeDrill[]>(this.base, { params }))
  }

  async getById(id: string): Promise<TriadShapeDrill> {
    return firstValueFrom(this.http.get<TriadShapeDrill>(`${this.base}/${id}`))
  }

  async getOne(id: string): Promise<TriadShapeDrill> {
    return this.getById(id)
  }

  async create(data: CreateTriadShapeDrillInput): Promise<TriadShapeDrill> {
    return firstValueFrom(this.http.post<TriadShapeDrill>(this.base, data))
  }

  async update(id: string, data: Partial<CreateTriadShapeDrillInput>): Promise<TriadShapeDrill> {
    return firstValueFrom(this.http.patch<TriadShapeDrill>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteTriadShapeDrillResult> {
    return firstValueFrom(this.http.delete<DeleteTriadShapeDrillResult>(`${this.base}/${id}`))
  }
}
