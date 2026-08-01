import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { TriadInversion, TriadStringSet } from '../domain/triad-shape'
import type {
  TriadDrill,
  TriadDrillAdvanceMode,
  TriadDrillInversionMode,
} from '../domain/triad-drill'

export interface CreateTriadDrillInput {
  name: string
  scaleId: string
  selectedDegrees: number[]
  stringSets: TriadStringSet[]
  inversionMode: TriadDrillInversionMode
  inversion: TriadInversion | null
  fretFrom: number
  fretTo: number
  advanceMode: TriadDrillAdvanceMode
  beatsPerChord: number
}

export interface DeleteTriadDrillResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class TriadDrillService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/triad-drills'

  async getAll(q?: string): Promise<TriadDrill[]> {
    const params: Record<string, string> = {}
    if (q) params['q'] = q
    return firstValueFrom(this.http.get<TriadDrill[]>(this.base, { params }))
  }

  async getById(id: string): Promise<TriadDrill> {
    return firstValueFrom(this.http.get<TriadDrill>(`${this.base}/${id}`))
  }

  async create(data: CreateTriadDrillInput): Promise<TriadDrill> {
    return firstValueFrom(this.http.post<TriadDrill>(this.base, data))
  }

  async update(id: string, data: Partial<CreateTriadDrillInput>): Promise<TriadDrill> {
    return firstValueFrom(this.http.put<TriadDrill>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteTriadDrillResult> {
    return firstValueFrom(this.http.delete<DeleteTriadDrillResult>(`${this.base}/${id}`))
  }
}
