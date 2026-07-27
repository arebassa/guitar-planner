import { Injectable, OnDestroy } from '@angular/core'
import { DURATION_BEATS, type NoteEvent } from '../../domain/sight-reading'

/**
 * Note-sequence player. Advances through a NoteEvent[] firing `onAdvance` at
 * the moment each note should sound and `onComplete` when the sequence ends. The
 * delay before each advance is the note's own duration at the given BPM, so
 * mixed rhythms play in time. Supports pause/resume.
 */
@Injectable({ providedIn: 'root' })
export class NoteSequencePlayerService implements OnDestroy {
  private timer: ReturnType<typeof setTimeout> | null = null
  private seq: NoteEvent[] = []
  private idx = 0
  private bpm = 60
  private onAdvance: ((index: number) => void) | null = null
  private onComplete: (() => void) | null = null
  private remainingMs = 0
  private segmentStart = 0
  private isPaused = false

  start(
    bpm: number,
    sequence: NoteEvent[],
    onAdvance: (index: number) => void,
    onComplete: () => void,
  ): void {
    this.stop()
    this.bpm = bpm > 0 ? bpm : 60
    this.seq = sequence
    this.onAdvance = onAdvance
    this.onComplete = onComplete
    this.idx = 0
    this.isPaused = false
    if (this.seq.length === 0) {
      onComplete()
      return
    }
    this.tick()
  }

  private tick(): void {
    this.onAdvance?.(this.idx)
    const beats = DURATION_BEATS[this.seq[this.idx].duration]
    this.remainingMs = beats * (60000 / this.bpm)
    this.segmentStart = Date.now()
    this.timer = setTimeout(() => this.advance(), this.remainingMs)
  }

  private advance(): void {
    this.clearTimer()
    this.idx += 1
    if (this.idx >= this.seq.length) {
      this.onComplete?.()
      return
    }
    this.tick()
  }

  pause(): void {
    if (this.isPaused || this.timer === null) return
    this.clearTimer()
    this.remainingMs = Math.max(0, this.remainingMs - (Date.now() - this.segmentStart))
    this.isPaused = true
  }

  resume(): void {
    if (!this.isPaused) return
    this.isPaused = false
    this.segmentStart = Date.now()
    this.timer = setTimeout(() => this.advance(), this.remainingMs)
  }

  stop(): void {
    this.clearTimer()
    this.seq = []
    this.idx = 0
    this.isPaused = false
    this.onAdvance = null
    this.onComplete = null
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }

  ngOnDestroy(): void {
    this.stop()
  }
}
