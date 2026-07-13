import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'

export interface GuitarProFileUploadResult {
  filePath: string
  originalFilename: string
  url: string
}

@Injectable({ providedIn: 'root' })
export class GuitarProFileService {
  private readonly http = inject(HttpClient)

  upload(exerciseId: string, file: File): Promise<GuitarProFileUploadResult> {
    const form = new FormData()
    form.append('file', file, file.name)
    return firstValueFrom(
      this.http.post<GuitarProFileUploadResult>(`/exercises/${exerciseId}/guitar-pro-file`, form),
    )
  }
}
