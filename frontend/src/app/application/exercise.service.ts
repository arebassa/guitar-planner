import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Exercise, ExerciseFilters, ManualPriority } from '../domain/exercise'
import type { SuccessCriterion } from '../domain/success-criterion'

export interface CreateExerciseInput {
  name: string
  successCriteria?: SuccessCriterion | null
  difficulty: number
  bpm?: number | null
  instructions?: string | null
  manualPriority?: ManualPriority | null
  fixedDuration?: boolean
  minDurationMinutes?: number | null
  maxDurationMinutes?: number | null
  targetDurationMinutes?: number | null
  favorite?: boolean
  temporaryBlockUntil?: string | null
  physicalIntensity?: number
  isWarmup?: boolean
  metronomePresetId?: string | null
  payload?: Record<string, unknown>
  categoryIds: string[]
  type?: string
  url?: string | null
  title?: string | null
  artistComposer?: string | null
  section?: string | null
  pieceStatusKey?: string | null
  currentBpm?: number | null
  targetBpm?: number | null
}

@Injectable({ providedIn: 'root' })
export class ExerciseService {
  private readonly http = inject(HttpClient)

  getAll(filters: ExerciseFilters = {}): Promise<Exercise[]> {
    const params = new URLSearchParams()
    if (filters.categoryId) params.set('categoryId', filters.categoryId)
    if (filters.archived !== undefined) params.set('archived', String(filters.archived))
    if (filters.favorite !== undefined) params.set('favorite', String(filters.favorite))
    const qs = params.toString()
    return firstValueFrom(this.http.get<Exercise[]>(`/exercises${qs ? '?' + qs : ''}`))
  }

  getOne(id: string): Promise<Exercise> {
    return firstValueFrom(this.http.get<Exercise>(`/exercises/${id}`))
  }

  create(data: CreateExerciseInput): Promise<Exercise> {
    return firstValueFrom(this.http.post<Exercise>('/exercises', data))
  }

  update(id: string, data: Partial<CreateExerciseInput>): Promise<Exercise> {
    return firstValueFrom(this.http.patch<Exercise>(`/exercises/${id}`, data))
  }

  archive(id: string): Promise<Exercise> {
    return firstValueFrom(this.http.post<Exercise>(`/exercises/${id}/archive`, {}))
  }

  duplicate(id: string): Promise<Exercise> {
    return firstValueFrom(this.http.post<Exercise>(`/exercises/${id}/duplicate`, {}))
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/exercises/${id}`))
  }
}
