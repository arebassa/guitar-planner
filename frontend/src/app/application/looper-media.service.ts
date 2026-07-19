import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'

export interface LooperMediaUploadResult {
  filePath: string
  originalFilename: string
  url: string
}

@Injectable({ providedIn: 'root' })
export class LooperMediaService {
  private readonly http = inject(HttpClient)

  upload(
    exerciseId: string,
    mediaKind: 'audio' | 'video',
    file: File,
  ): Promise<LooperMediaUploadResult> {
    const form = new FormData()
    form.append('file', file, file.name)
    return firstValueFrom(
      this.http.post<LooperMediaUploadResult>(
        `/exercises/${exerciseId}/looper-media?mediaKind=${mediaKind}`,
        form,
      ),
    )
  }
}
