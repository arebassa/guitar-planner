import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { Practice } from '../domain/practice'

@Injectable({ providedIn: 'root' })
export class PracticeService {
  private readonly http = inject(HttpClient)

  generate(templateId: string, count = 1): Promise<Practice[]> {
    return firstValueFrom(
      this.http.post<Practice[]>(`/templates/${templateId}/practices?count=${count}`, {}),
    )
  }

  getPending(): Promise<Practice[]> {
    return firstValueFrom(this.http.get<Practice[]>('/practices'))
  }

  discard(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`/practices/${id}`))
  }

  regenerate(id: string): Promise<Practice> {
    return firstValueFrom(this.http.post<Practice>(`/practices/${id}/regenerate`, {}))
  }
}
