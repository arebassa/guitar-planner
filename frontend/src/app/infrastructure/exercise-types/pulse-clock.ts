/**
 * The single time reference of a chord progression (ADR-0085): the grid cell is
 * always derived from the time elapsed since the start, pauses excluded, so
 * chord, bar and stroke cannot drift apart.
 */
export class PulseClock {
  private timer: ReturnType<typeof setTimeout> | null = null
  private startedAt = 0
  private elapsedBeforePause = 0
  private cellMs = 0
  private cell = -1
  private onCell: ((cell: number) => void) | null = null
  private paused = false

  start(cellMs: number, onCell: (cell: number) => void): void {
    this.stop()
    this.cellMs = cellMs
    this.onCell = onCell
    this.startedAt = Date.now()
    this.tick()
  }

  private tick(): void {
    const elapsed = this.elapsedBeforePause + Date.now() - this.startedAt
    // Half a millisecond of tolerance: timers and fractions round both ways.
    const cell = Math.floor((elapsed + 0.5) / this.cellMs)
    if (cell !== this.cell) {
      this.cell = cell
      this.onCell?.(cell)
    }
    this.timer = setTimeout(() => this.tick(), Math.max(1, (cell + 1) * this.cellMs - elapsed))
  }

  pause(): void {
    if (this.paused || this.timer === null) return
    clearTimeout(this.timer)
    this.timer = null
    this.elapsedBeforePause += Date.now() - this.startedAt
    this.paused = true
  }

  resume(): void {
    if (!this.paused) return
    this.paused = false
    this.startedAt = Date.now()
    this.tick()
  }

  isPaused(): boolean {
    return this.paused
  }

  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
    this.elapsedBeforePause = 0
    this.cell = -1
    this.paused = false
  }
}
