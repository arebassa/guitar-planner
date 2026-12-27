import { HttpClient, HttpParams } from '@angular/common/http'
import { Injectable, inject } from '@angular/core'
import { firstValueFrom } from 'rxjs'
import type { FretboardStats, FretboardStatsFilters } from '../domain/fretboard-stats'

@Injectable({ providedIn: 'root' })
export class FretboardStatsService {
  private readonly http = inject(HttpClient)

  get(filters: FretboardStatsFilters): Promise<FretboardStats> {
    let params = new HttpParams()
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, value)
    }
    return firstValueFrom(this.http.get<FretboardStats>('/answers/stats', { params }))
  }
}
