import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Variation, CreateVariationInput, UpdateVariationInput } from '../domain/variation'

@Injectable({ providedIn: 'root' })
export class VariationService {
  private readonly http = inject(HttpClient)

  getAll(exerciseId: string, includeArchived = false): Promise<Variation[]> {
    const params = includeArchived ? '?archived=true' : ''
    return firstValueFrom(
      this.http.get<Variation[]>(`/exercises/${exerciseId}/variations${params}`),
    )
  }

  create(exerciseId: string, input: CreateVariationInput): Promise<Variation> {
    return firstValueFrom(this.http.post<Variation>(`/exercises/${exerciseId}/variations`, input))
  }

  update(exerciseId: string, varId: string, input: UpdateVariationInput): Promise<Variation> {
    return firstValueFrom(
      this.http.patch<Variation>(`/exercises/${exerciseId}/variations/${varId}`, input),
    )
  }

  archive(exerciseId: string, varId: string): Promise<Variation> {
    return firstValueFrom(
      this.http.post<Variation>(`/exercises/${exerciseId}/variations/${varId}/archive`, {}),
    )
  }

  delete(exerciseId: string, varId: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/exercises/${exerciseId}/variations/${varId}`))
  }
}
