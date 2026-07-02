import { Injectable, OnDestroy } from '@angular/core'

/**
 * Shared 1-second countdown timer. Extracted so both `fretboard_notes` and
 * `fretboard_sweep` executions can reuse the same tick logic.
 *
 * `start` calls `onTick(remaining)` immediately with the full duration, then
 * once per second with the decremented value. When it reaches 0 it fires a
 * final `onTick(0)` followed by `onComplete()` and stops itself.
 */
@Injectable()
export class CountdownTimerService implements OnDestroy {
  private ref: ReturnType<typeof setInterval> | null = null

  start(seconds: number, onTick: (remaining: number) => void, onComplete: () => void): void {
    this.stop()
    let remaining = seconds
    onTick(remaining)
    this.ref = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        this.stop()
        onTick(0)
        onComplete()
      } else {
        onTick(remaining)
      }
    }, 1000)
  }

  stop(): void {
    if (this.ref) {
      clearInterval(this.ref)
      this.ref = null
    }
  }

  ngOnDestroy(): void {
    this.stop()
  }
}
