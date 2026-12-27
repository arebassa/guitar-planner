import { HttpClient } from '@angular/common/http'
import { Injectable, inject } from '@angular/core'
import { firstValueFrom } from 'rxjs'
import type { QuestionAnswer } from '../domain/exercise-type'

/** Sends answers as they happen; what fails is kept and sent with the next one. */
@Injectable({ providedIn: 'root' })
export class AnswerRecorderService {
  private readonly http = inject(HttpClient)
  private pending: { url: string; answer: QuestionAnswer }[] = []
  private sending: Promise<void> | null = null

  record(practiceId: string, pexId: string, answer: QuestionAnswer): void {
    const url = `/practices/${practiceId}/planned-exercises/${pexId}/answers`
    this.pending.push({ url, answer })
    void this.flush()
  }

  flush(): Promise<void> {
    this.sending ??= this.send().finally(() => (this.sending = null))
    return this.sending
  }

  private async send(): Promise<void> {
    while (this.pending.length > 0) {
      const { url } = this.pending[0]!
      const batch = this.pending.filter((p) => p.url === url)
      try {
        await firstValueFrom(this.http.post(url, { answers: batch.map((p) => p.answer) }))
      } catch (err) {
        // Refused answers would be refused again; anything else is retried later.
        const status = (err as { status?: number }).status ?? 0
        if (status < 400 || status >= 500) return
      }
      this.pending = this.pending.filter((p) => !batch.includes(p))
    }
  }
}
