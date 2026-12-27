import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { PracticeTemplate, BlockWarning, BlockInput } from '../domain/template'

export interface CreateTemplateInput {
  name: string
  description?: string | null
  totalDurationMinutes: number | null
  restBetweenExercises?: boolean
  restDurationSeconds?: number
  longRestEveryNExercises?: number | null
  longRestDurationSeconds?: number | null
  preStartCountdownSeconds?: number
  blocks: BlockInput[]
}

@Injectable({ providedIn: 'root' })
export class TemplateService {
  private readonly http = inject(HttpClient)

  getAll(includeArchived = false): Promise<PracticeTemplate[]> {
    const qs = includeArchived ? '?archived=true' : ''
    return firstValueFrom(this.http.get<PracticeTemplate[]>(`/templates${qs}`))
  }

  getOne(id: string): Promise<PracticeTemplate> {
    return firstValueFrom(this.http.get<PracticeTemplate>(`/templates/${id}`))
  }

  create(data: CreateTemplateInput): Promise<PracticeTemplate> {
    return firstValueFrom(this.http.post<PracticeTemplate>('/templates', data))
  }

  update(id: string, data: Partial<CreateTemplateInput>): Promise<PracticeTemplate> {
    return firstValueFrom(this.http.patch<PracticeTemplate>(`/templates/${id}`, data))
  }

  archive(id: string): Promise<PracticeTemplate> {
    return firstValueFrom(this.http.post<PracticeTemplate>(`/templates/${id}/archive`, {}))
  }

  duplicate(id: string): Promise<PracticeTemplate> {
    return firstValueFrom(this.http.post<PracticeTemplate>(`/templates/${id}/duplicate`, {}))
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/templates/${id}`))
  }

  getBlockWarnings(id: string): Promise<BlockWarning[]> {
    return firstValueFrom(this.http.get<BlockWarning[]>(`/templates/${id}/block-warnings`))
  }
}
