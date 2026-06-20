import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { DashboardData } from '../domain/dashboard'

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient)

  get(): Promise<DashboardData> {
    return firstValueFrom(this.http.get<DashboardData>('/dashboard'))
  }
}
