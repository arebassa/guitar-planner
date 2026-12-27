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

  /** Forgets the measure altogether. */
  reset(): void {
    this.exerciseId = null
    this.accumulatedMs = 0
    this.runningSince = null
    this.stopped = false
  }

  /** Brings back a measure taken before a reload, not running yet. */
  restore(exerciseId: string, milliseconds: number): void {
    this.exerciseId = exerciseId
    this.accumulatedMs = milliseconds
    this.runningSince = null
    this.stopped = false
  }

  /** Active milliseconds, or `null` when this exercise was never measured. */
  milliseconds(exerciseId: string): number | null {
    if (this.exerciseId !== exerciseId) return null
    const running = this.runningSince === null ? 0 : Date.now() - this.runningSince
    return this.accumulatedMs + running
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
    const ms = this.milliseconds(exerciseId)
    return ms === null ? null : Math.floor(ms / 1000)
  }

  private freeze(): void {
    if (this.runningSince === null) return
    this.accumulatedMs += Date.now() - this.runningSince
    this.runningSince = null
  }
}
