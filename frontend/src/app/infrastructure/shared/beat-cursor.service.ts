import { Injectable, OnDestroy } from '@angular/core'

export interface BeatCursorOptions {
  /** Beats per minute; falls back to 60 when 0 or negative. */
  bpm: number
  /** Total number of items in the sequence. */
  itemCount: number
  /** How many beats each item holds before advancing. */
  beatsPerItem: number
  /** true: wraps back to item 0 forever (chord_changes, chord_progression).
   *  false: stops and calls onComplete after the last item (degree_changes). */
  loop: boolean
  /** Called on every beat with the beat index within the current item (0-based). */
  onBeat: (beatInItem: number) => void
  /** Called whenever the cursor moves to a new item (including wrapping to 0 on loop). */
  onAdvance: (itemIndex: number) => void
  /** Called once when a non-looping sequence reaches its end. */
  onComplete?: () => void
}

/**
 * Fixed-tempo cursor shared by the "BPM + N beats per item" execution family
 * (chord_changes, chord_progression, degree_changes) — replaces the
 * copy-pasted setInterval/beat-counting logic previously duplicated across
 * those three. Ticks every beat (not every item), so callers that want a
 * beat-dot animation get one via `onBeat`; callers that don't (degree_changes)
 * can just ignore it and only read `onAdvance`. Supports pause/resume with
 * elapsed-time compensation, mirroring NoteSequencePlayerService. See ADR-0044.
 */
@Injectable({ providedIn: 'root' })
export class BeatCursorService implements OnDestroy {
  private timer: ReturnType<typeof setTimeout> | null = null
  private opts: BeatCursorOptions | null = null
  private beat = 0
  private index = 0
  private intervalMs = 0
  private remainingMs = 0
  private segmentStart = 0
  private paused = false

  start(opts: BeatCursorOptions): void {
    this.stop()
    this.opts = opts
    this.beat = 0
    this.index = 0
    this.paused = false
    this.intervalMs = 60000 / (opts.bpm > 0 ? opts.bpm : 60)
    this.scheduleNext()
  }

  private scheduleNext(): void {
    this.remainingMs = this.intervalMs
    this.segmentStart = Date.now()
    this.timer = setTimeout(() => this.tick(), this.remainingMs)
  }

  private tick(): void {
    const opts = this.opts
    if (!opts) return

    const nextBeat = this.beat + 1
    if (nextBeat >= opts.beatsPerItem) {
      const nextIndex = this.index + 1
      if (nextIndex >= opts.itemCount) {
        if (opts.loop) {
          this.beat = 0
          this.index = 0
          opts.onBeat(0)
          opts.onAdvance(0)
        } else {
          opts.onComplete?.()
          this.stop()
          return
        }
      } else {
        this.beat = 0
        this.index = nextIndex
        opts.onBeat(0)
        opts.onAdvance(this.index)
      }
    } else {
      this.beat = nextBeat
      opts.onBeat(this.beat)
    }
    this.scheduleNext()
  }

  pause(): void {
    if (this.paused || this.timer === null) return
    clearTimeout(this.timer)
    this.timer = null
    this.remainingMs = Math.max(0, this.remainingMs - (Date.now() - this.segmentStart))
    this.paused = true
  }

  resume(): void {
    if (!this.paused) return
    this.paused = false
    this.segmentStart = Date.now()
    this.timer = setTimeout(() => this.tick(), this.remainingMs)
  }

  isPaused(): boolean {
    return this.paused
  }

  stop(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.opts = null
    this.beat = 0
    this.index = 0
    this.paused = false
  }

  ngOnDestroy(): void {
    this.stop()
  }
}
