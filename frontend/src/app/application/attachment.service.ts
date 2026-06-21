import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'
import type { ExerciseAttachment } from '../domain/exercise-attachment'

@Injectable({ providedIn: 'root' })
export class AttachmentService {
  private readonly http = inject(HttpClient)

  getAll(exerciseId: string): Promise<ExerciseAttachment[]> {
    return firstValueFrom(
      this.http.get<ExerciseAttachment[]>(`/exercises/${exerciseId}/attachments`),
    )
  }

  upload(exerciseId: string, file: File): Promise<ExerciseAttachment> {
    const form = new FormData()
    form.append('file', file, file.name)
    return firstValueFrom(
      this.http.post<ExerciseAttachment>(`/exercises/${exerciseId}/attachments`, form),
    )
  }

  delete(exerciseId: string, attachmentId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/exercises/${exerciseId}/attachments/${attachmentId}`),
    )
  }
}
