import { Injectable, signal } from '@angular/core'
import type { Practice } from '../domain/practice'

@Injectable({ providedIn: 'root' })
export class ActivePracticeService {
  readonly practice = signal<Practice | null>(null)

  start(practice: Practice): void {
    this.practice.set(practice)
  }

  end(): void {
    this.practice.set(null)
  }
}
