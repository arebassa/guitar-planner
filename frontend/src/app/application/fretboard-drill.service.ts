import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type {
  FretboardDrill,
  FretboardTimer,
  FretboardAnswerMode,
  FretboardOnWrongAnswer,
  ChromaticNote,
} from '../domain/fretboard-drill'

export interface CreateFretboardDrillInput {
  name: string
  fretFrom: number
  fretTo: number
  strings: number[]
  allowedNotes: ChromaticNote[]
  noteCount: number | null
  timer: FretboardTimer
  answerMode: FretboardAnswerMode
  onWrongAnswer: FretboardOnWrongAnswer
}

export interface DeleteFretboardDrillResult {
  affectedExercises: number
}

@Injectable({ providedIn: 'root' })
export class FretboardDrillService {
  private readonly http = inject(HttpClient)
  private readonly base = '/library/fretboard-drills'

  async getAll(q?: string): Promise<FretboardDrill[]> {
    const params: Record<string, string> = {}
    if (q) params['q'] = q
    return firstValueFrom(this.http.get<FretboardDrill[]>(this.base, { params }))
  }

  async getById(id: string): Promise<FretboardDrill> {
    return firstValueFrom(this.http.get<FretboardDrill>(`${this.base}/${id}`))
  }

  async getOne(id: string): Promise<FretboardDrill> {
    return this.getById(id)
  }

  async create(data: CreateFretboardDrillInput): Promise<FretboardDrill> {
    return firstValueFrom(this.http.post<FretboardDrill>(this.base, data))
  }

  async update(id: string, data: Partial<CreateFretboardDrillInput>): Promise<FretboardDrill> {
    return firstValueFrom(this.http.patch<FretboardDrill>(`${this.base}/${id}`, data))
  }

  async delete(id: string): Promise<DeleteFretboardDrillResult> {
    return firstValueFrom(this.http.delete<DeleteFretboardDrillResult>(`${this.base}/${id}`))
  }
}
