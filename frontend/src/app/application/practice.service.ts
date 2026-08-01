import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Practice, PaginatedHistory, PracticeHistoryItem } from '../domain/practice'

export interface ExecutePayload {
  rating: number
  actualBpm?: number | null
  criteriaMet?: boolean | null
  notes?: string | null
  durationSeconds?: number | null
  checklistResults?: { text: string; met: boolean }[] | null
}

@Injectable({ providedIn: 'root' })
export class PracticeService {
  private readonly http = inject(HttpClient)

  startQuick(
    exerciseId: string,
    data: { mode: 'timed' | 'indefinite'; seconds: number; preStartCountdownSeconds?: number },
  ): Promise<Practice> {
    return firstValueFrom(
      this.http.post<Practice>('/practices/quick', {
        exerciseId,
        plannedDurationMode: data.mode,
        plannedDurationSeconds: data.seconds,
        preStartCountdownSeconds: data.preStartCountdownSeconds ?? 0,
      }),
    )
  }

  generate(templateId: string, count = 1): Promise<Practice[]> {
    return firstValueFrom(
      this.http.post<Practice[]>(`/templates/${templateId}/practices?count=${count}`, {}),
    )
  }

  getPending(): Promise<Practice[]> {
    return firstValueFrom(this.http.get<Practice[]>('/practices'))
  }

  getHistory(page = 1, pageSize = 20): Promise<PaginatedHistory> {
    return firstValueFrom(
      this.http.get<PaginatedHistory>(
        `/practices?status=completed,partially_completed&page=${page}&pageSize=${pageSize}`,
      ),
    )
  }

  getById(id: string): Promise<PracticeHistoryItem> {
    return firstValueFrom(this.http.get<PracticeHistoryItem>(`/practices/${id}`))
  }

  discard(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/practices/${id}`))
  }

  regenerate(id: string): Promise<Practice> {
    return firstValueFrom(this.http.post<Practice>(`/practices/${id}/regenerate`, {}))
  }

  start(id: string): Promise<Practice> {
    return firstValueFrom(this.http.post<Practice>(`/practices/${id}/start`, {}))
  }

  pause(id: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`/practices/${id}/pause`, {}))
  }

  resume(id: string): Promise<void> {
    return firstValueFrom(this.http.post<void>(`/practices/${id}/resume`, {}))
  }

  execute(practiceId: string, pexId: string, data: ExecutePayload): Promise<Practice> {
    return firstValueFrom(
      this.http.post<Practice>(`/practices/${practiceId}/planned-exercises/${pexId}/execute`, data),
    )
  }

  skip(practiceId: string, pexId: string): Promise<Practice> {
    return firstValueFrom(
      this.http.post<Practice>(`/practices/${practiceId}/planned-exercises/${pexId}/skip`, {}),
    )
  }

  complete(
    id: string,
    data?: { overallRating?: number | null; notes?: string | null },
  ): Promise<Practice> {
    return firstValueFrom(this.http.post<Practice>(`/practices/${id}/complete`, data ?? {}))
  }

  endRest(id: string, skipped = false): Promise<void> {
    return firstValueFrom(this.http.post<void>(`/practices/${id}/rest/end?skipped=${skipped}`, {}))
  }

  getByDate(date: string): Promise<Practice[]> {
    return firstValueFrom(this.http.get<Practice[]>(`/practices?date=${date}`))
  }

  getUnscheduled(): Promise<Practice[]> {
    return firstValueFrom(this.http.get<Practice[]>('/practices?scheduledDate=none'))
  }

  getLabels(): Promise<string[]> {
    return firstValueFrom(this.http.get<string[]>('/practices/labels'))
  }

  schedule(id: string, scheduledDate: string | null, label: string | null): Promise<Practice> {
    return firstValueFrom(this.http.patch<Practice>(`/practices/${id}`, { scheduledDate, label }))
  }

  bulkGenerate(
    slots: { date: string; templateId: string; label?: string | null }[],
  ): Promise<Practice[]> {
    return firstValueFrom(this.http.post<Practice[]>('/practices/bulk-generate', { slots }))
  }

  countPendingByRange(from: string, to: string, weekdays: number[]): Promise<{ count: number }> {
    const params = new URLSearchParams({ from, to })
    if (weekdays.length) params.set('weekdays', weekdays.join(','))
    return firstValueFrom(this.http.get<{ count: number }>(`/practices/pending/count?${params}`))
  }

  discardPendingByRange(from: string, to: string, weekdays: number[]): Promise<void> {
    const params = new URLSearchParams({ from, to })
    if (weekdays.length) params.set('weekdays', weekdays.join(','))
    return firstValueFrom(this.http.delete<void>(`/practices/pending?${params}`))
  }
}
