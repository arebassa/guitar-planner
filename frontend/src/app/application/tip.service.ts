import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Tip } from '../domain/tip'

export interface CreateTipPayload {
  content: string
  categoryId?: string | null
  weight?: number
}

export interface UpdateTipPayload {
  content?: string
  categoryId?: string | null
  weight?: number
  active?: boolean
}

@Injectable({ providedIn: 'root' })
export class TipService {
  private readonly http = inject(HttpClient)

  getAll(): Promise<Tip[]> {
    return firstValueFrom(this.http.get<Tip[]>('/tips'))
  }

  getNext(
    context: 'dashboard' | 'practice_start' = 'dashboard',
    categoryId?: string,
  ): Promise<Tip | null> {
    const params = categoryId
      ? `?context=${context}&categoryId=${categoryId}`
      : `?context=${context}`
    return firstValueFrom(this.http.get<Tip | null>(`/tips/next${params}`))
  }

  create(data: CreateTipPayload): Promise<Tip> {
    return firstValueFrom(this.http.post<Tip>('/tips', data))
  }

  update(id: string, data: UpdateTipPayload): Promise<Tip> {
    return firstValueFrom(this.http.patch<Tip>(`/tips/${id}`, data))
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/tips/${id}`))
  }
}
