/** `chord_progression` Exercise payload and its timeline (ADR-0085). A pulse is
 *  one beat of the strumming grid: in 6/8, each of the six eighths. */

export type Harmony = 'degrees' | 'chords'

export interface ChordEntry {
  /** Identity of this appearance: the same chord may appear several times. */
  id?: string
  chordId: string
  fingeringId: string | null
  /** Absent: inherits `beatsPerChord`. */
  beats?: number
}

export interface DegreeEntry {
  degree: number
  quality: string
  beats?: number
}

export const DEFAULT_BEATS_PER_CHORD = 4
export const DEFAULT_PROGRESSION_BPM = 60

export interface TimelineChord {
  label: string
  /** Second line: the roman numeral of a degree. */
  detail?: string
  beats: number
}

/** A stretch of one bar under one chord. */
export interface BarSegment {
  /** Pulse within the bar, from 0. */
  from: number
  length: number
  chordIndex: number
  /** False when the chord comes from the previous bar. */
  starts: boolean
  /** Belongs to the next turn of the progression. */
  nextCycle: boolean
}

export function pulsesPerBar(timeSignature: string): number {
  return Number(timeSignature.split('/')[0]) || 4
}

export function totalPulses(chords: readonly { beats: number }[]): number {
  return chords.reduce((sum, c) => sum + c.beats, 0)
}

/** The chord sounding at `pulse`, counted from the start of the first turn. */
export function chordAt(
  chords: readonly { beats: number }[],
  pulse: number,
): { index: number; into: number; remaining: number } {
  const total = totalPulses(chords)
  if (total <= 0) return { index: 0, into: 0, remaining: 0 }
  let into = pulse % total
  let index = 0
  while (into >= chords[index].beats) into -= chords[index++].beats
  return { index, into, remaining: chords[index].beats - into }
}

/** The chord changes over bar number `bar` (from 0, never wrapped). */
export function barSegments(
  chords: readonly { beats: number }[],
  perBar: number,
  bar: number,
): BarSegment[] {
  const total = totalPulses(chords)
  if (total <= 0) return []
  const segments: BarSegment[] = []
  for (let from = 0; from < perBar; ) {
    const pulse = bar * perBar + from
    const at = chordAt(chords, pulse)
    const length = Math.min(at.remaining, perBar - from)
    segments.push({
      from,
      length,
      chordIndex: at.index,
      starts: at.into === 0,
      nextCycle: pulse >= total,
    })
    from += length
  }
  return segments
}

/** Bars needed to show one whole turn of the progression. */
export function barsPerCycle(chords: readonly { beats: number }[], perBar: number): number {
  return Math.ceil(totalPulses(chords) / perBar)
}
