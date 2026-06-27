import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { ChecklistTemplate } from '../domain/checklist-template'

export interface CreateChecklistTemplatePayload {
  name: string
  description?: string | null
  tags?: string[]
  items: string[]
}

export interface UpdateChecklistTemplatePayload {
  name?: string
  description?: string | null
  tags?: string[]
  items?: string[]
}

@Injectable({ providedIn: 'root' })
export class ChecklistTemplateService {
  private readonly http = inject(HttpClient)

  getAll(params?: { q?: string; tag?: string }): Promise<ChecklistTemplate[]> {
    const qs = new URLSearchParams()
    if (params?.q) qs.set('q', params.q)
    if (params?.tag) qs.set('tag', params.tag)
    const query = qs.toString() ? `?${qs}` : ''
    return firstValueFrom(
      this.http.get<ChecklistTemplate[]>(`/library/checklist-templates${query}`),
    )
  }

  getOne(id: string): Promise<ChecklistTemplate> {
    return firstValueFrom(this.http.get<ChecklistTemplate>(`/library/checklist-templates/${id}`))
  }

  getTags(): Promise<string[]> {
    return firstValueFrom(this.http.get<string[]>('/library/checklist-templates/tags'))
  }

  create(data: CreateChecklistTemplatePayload): Promise<ChecklistTemplate> {
    return firstValueFrom(this.http.post<ChecklistTemplate>('/library/checklist-templates', data))
  }

  update(id: string, data: UpdateChecklistTemplatePayload): Promise<ChecklistTemplate> {
    return firstValueFrom(
      this.http.put<ChecklistTemplate>(`/library/checklist-templates/${id}`, data),
    )
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/library/checklist-templates/${id}`))
  }
}
