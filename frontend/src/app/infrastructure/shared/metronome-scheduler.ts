import type { MetronomeBeat, MetronomeCell, MetronomePreset } from '../../domain/metronome-preset'

/**
 * Pure scheduling math for the Metrónomo (ADR-0063/ADR-0064) — deliberately
 * framework- and audio-API-free so it's testable by feeding synthetic clock
 * values, without needing a real AudioContext/Worker (not available in the
 * jsdom test environment, and real-time audio precision isn't something CI
 * can assert directly anyway). `MetronomeClickEngine` is the thin Angular
 * wrapper that drives this with a real AudioContext clock.
 */

export interface FlatCell {
  readonly cell: MetronomeCell
  /** The pulse's subdivisionCount — every cell within the same pulse shares it. */
  readonly subdivisionCount: number
  /** 0-based index into `beats[]` of the pulse this cell belongs to — every
   *  cell within the same pulse (subdivisions included) shares it (ADR-0069). */
  readonly beatIndex: number
}

/** Flattens `beats[]` (one entry per pulse) into a linear per-cell sequence,
 *  in bar-playback order. */
export function flattenBeats(beats: MetronomeBeat[]): FlatCell[] {
  const flat: FlatCell[] = []
  beats.forEach((beat, beatIndex) => {
    for (const cell of beat.cells) {
      flat.push({ cell, subdivisionCount: beat.subdivisionCount, beatIndex })
    }
  })
  return flat
}

/** A pulse lasts `60 / bpm` seconds; each of its cells gets an equal share. */
export function cellDurationSeconds(bpm: number, subdivisionCount: number): number {
  const safeBpm = bpm > 0 ? bpm : 60
  const safeSubdivision = subdivisionCount > 0 ? subdivisionCount : 1
  return 60 / safeBpm / safeSubdivision
}

/** Recomputes the Ramp's currently-effective BPM (ADR-0064) — a no-op
 *  returning `baseBpm` when the preset has no Ramp enabled. `elapsedBars`/
 *  `elapsedSeconds` exclude any paused duration (the caller is responsible
 *  for that, see `MetronomeScheduler.resume`). Domain validation guarantees
 *  the climb always goes upward (target > start in every mode), so holding
 *  at the ceiling/max is just `Math.min`. */
export function computeEffectiveBpm(
  preset: MetronomePreset,
  baseBpm: number,
  elapsedBars: number,
  elapsedSeconds: number,
): number {
  if (!preset.rampEnabled || !preset.rampMode) return baseBpm

  let start: number
  let target: number
  if (preset.rampMode === 'ceiling') {
    target = baseBpm
    start = baseBpm - (preset.rampOffsetBpm ?? 0)
  } else if (preset.rampMode === 'floor') {
    start = baseBpm
    target = baseBpm + (preset.rampOffsetBpm ?? 0)
  } else {
    start = preset.startBpm ?? baseBpm
    target = preset.maxBpm ?? baseBpm
  }

  const elapsed = preset.rampTrigger === 'time' ? elapsedSeconds : elapsedBars
  const interval = preset.rampInterval ?? 1
  const increments = interval > 0 ? Math.floor(elapsed / interval) : 0
  const increment = preset.rampIncrementBpm ?? 0

  return Math.min(target, start + increments * increment)
}

export interface ScheduledClick {
  readonly cell: MetronomeCell
  /** Same clock as the `now`/`until` values passed to the scheduler. */
  readonly time: number
  /** The currently-effective BPM (ADR-0064's Ramp, or just the base BPM
   *  when no Ramp is active) at the moment this click was scheduled — the
   *  same value already computed to place the click, exposed so callers can
   *  show a live "what's actually playing" readout (ADR-0066) without a
   *  second, redundant BPM computation on their own clock. */
  readonly bpm: number
  /** 0-based index into `preset.beats[]` of the pulse this click belongs to
   *  (ADR-0069) — see `FlatCell.beatIndex`. */
  readonly beatIndex: number
}

/**
 * Advances a cursor through a preset's flattened cell sequence, looping
 * forever, recomputing the Ramp's effective BPM before each cell (per
 * ADR-0063 — "the engine always schedules the next click at the
 * currently-effective BPM"). All times are plain seconds in whatever clock
 * the caller uses (`AudioContext.currentTime` in production, synthetic
 * values in tests).
 */
export class MetronomeScheduler {
  private readonly flatCells: FlatCell[]
  private readonly cellsPerBar: number
  private cellCursor = 0
  private barsElapsed = 0
  private nextClickTime: number
  private pausedElapsedSeconds = 0
  private pauseStartedAt: number | null = null

  constructor(
    private readonly preset: MetronomePreset,
    private readonly baseBpm: number,
    private readonly startTime: number,
  ) {
    this.flatCells = flattenBeats(preset.beats)
    this.cellsPerBar = this.flatCells.length
    this.nextClickTime = startTime
  }

  isPaused(): boolean {
    return this.pauseStartedAt !== null
  }

  pause(now: number): void {
    if (this.pauseStartedAt !== null) return
    this.pauseStartedAt = now
  }

  resume(now: number): void {
    if (this.pauseStartedAt === null) return
    const pausedFor = now - this.pauseStartedAt
    this.pausedElapsedSeconds += pausedFor
    this.nextClickTime += pausedFor
    this.pauseStartedAt = null
  }

  /** Returns every click due strictly before `until`, advancing internal
   *  state past them. Returns `[]` while paused or when the preset has no
   *  cells to play (defensive — domain validation should prevent an empty
   *  `beats[]`, but an infinite loop here would hang the caller). */
  collectDue(until: number): ScheduledClick[] {
    if (this.isPaused() || this.cellsPerBar === 0) return []

    const due: ScheduledClick[] = []
    while (this.nextClickTime < until) {
      const flat = this.flatCells[this.cellCursor]!

      const elapsedSeconds = this.nextClickTime - this.startTime - this.pausedElapsedSeconds
      const bpm = computeEffectiveBpm(this.preset, this.baseBpm, this.barsElapsed, elapsedSeconds)
      due.push({ cell: flat.cell, time: this.nextClickTime, bpm, beatIndex: flat.beatIndex })
      this.nextClickTime += cellDurationSeconds(bpm, flat.subdivisionCount)

      this.cellCursor++
      if (this.cellCursor >= this.cellsPerBar) {
        this.cellCursor = 0
        this.barsElapsed++
      }
    }
    return due
  }
}
