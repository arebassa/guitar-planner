/**
 * Measures an exercise's active time (issue #544), from the moment it starts
 * until it ends, excluding pauses. Drives both the on-screen countdown and the
 * Execution's recorded actual duration.
 * Timestamp-based rather than tick-counting, so a throttled background tab
 * doesn't lose time.
 */
export class ActiveTimeStopwatch {
  private exerciseId: string | null = null
  private accumulatedMs = 0
  private runningSince: number | null = null
  private stopped = false

  start(exerciseId: string): void {
    this.exerciseId = exerciseId
    this.accumulatedMs = 0
    this.runningSince = Date.now()
    this.stopped = false
  }

  setPaused(paused: boolean): void {
    if (this.exerciseId === null || this.stopped) return
    if (paused) {
      this.freeze()
    } else {
      this.runningSince ??= Date.now()
    }
  }

  stop(): void {
    this.freeze()
    this.stopped = true
  }

  /** Whole seconds, or `null` when this exercise was never measured. */
  seconds(exerciseId: string): number | null {
    if (this.exerciseId !== exerciseId) return null
    const running = this.runningSince === null ? 0 : Date.now() - this.runningSince
    return Math.floor((this.accumulatedMs + running) / 1000)
  }

  private freeze(): void {
    if (this.runningSince === null) return
    this.accumulatedMs += Date.now() - this.runningSince
    this.runningSince = null
  }
}
