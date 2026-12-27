import { Injectable, OnDestroy } from '@angular/core'

/**
 * Shared 1-second countdown timer. Extracted so both `fretboard_notes` and
 * `fretboard_sweep` executions can reuse the same tick logic.
 *
 * `start` calls `onTick(remaining)` immediately with the full duration, then
 * once per second with the decremented value. When it reaches 0 it fires a
 * final `onTick(0)` followed by `onComplete()` and stops itself. Supports
 * pause/resume — coarse (1s granularity), no need for elapsed-time
 * compensation the way the beat-driven services need it. See ADR-0044.
 */
@Injectable()
export class CountdownTimerService implements OnDestroy {
  private ref: ReturnType<typeof setInterval> | null = null
  private remaining = 0
  private onTick: ((remaining: number) => void) | null = null
  private onComplete: (() => void) | null = null
  private paused = false

  start(seconds: number, onTick: (remaining: number) => void, onComplete: () => void): void {
    this.stop()
    this.remaining = seconds
    this.onTick = onTick
    this.onComplete = onComplete
    this.paused = false
    onTick(this.remaining)
    this.scheduleTick()
  }

  private scheduleTick(): void {
    this.ref = setInterval(() => this.tick(), 1000)
  }

  private tick(): void {
    this.remaining -= 1
    if (this.remaining <= 0) {
      // stop() drops the callbacks, and onComplete may start the next
      // countdown, so take them first.
      const { onTick, onComplete } = this
      this.stop()
      onTick?.(0)
      onComplete?.()
    } else {
      this.onTick?.(this.remaining)
    }
  }

  pause(): void {
    if (this.paused || this.ref === null) return
    clearInterval(this.ref)
    this.ref = null
    this.paused = true
  }

  resume(): void {
    if (!this.paused) return
    this.paused = false
    this.scheduleTick()
  }

  isPaused(): boolean {
    return this.paused
  }

  stop(): void {
    if (this.ref) {
      clearInterval(this.ref)
      this.ref = null
    }
    this.onTick = null
    this.onComplete = null
    this.paused = false
  }

  ngOnDestroy(): void {
    this.stop()
  }
}
