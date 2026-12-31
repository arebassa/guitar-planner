/** Reads a `chord_progression` payload, live or frozen, into what the views draw. */
import {
  DEFAULT_BEATS_PER_CHORD,
  type ChordEntry,
  type DegreeEntry,
  type Harmony,
  type TimelineChord,
} from '../../domain/chord-progression-exercise'
import type { ChordFingeringData } from '../../domain/chord-fingering'
import { qualitySuffix, resolveDegree, toRoman } from '../exercises/forms/degree-resolver.utils'

export interface ViewChordEntry extends ChordEntry {
  /** Frozen in the Practice, or loaded from the library for a live payload. */
  name?: string
  fingering?: { label: string; fingeringData: ChordFingeringData } | null
}

export function harmonyOf(payload: Record<string, unknown>): Harmony {
  return payload['harmony'] === 'chords' ? 'chords' : 'degrees'
}

/** Frozen in the Practice (ADR-0080), else the exercise override, else 4. */
export function beatsPerChordOf(payload: Record<string, unknown>): number {
  const config = payload['config'] as { beatsPerChord?: number } | undefined
  const overrides = payload['overrides'] as { beatsPerChord?: number } | undefined
  return config?.beatsPerChord ?? overrides?.beatsPerChord ?? DEFAULT_BEATS_PER_CHORD
}

export function degreeLabel(d: DegreeEntry): string {
  return toRoman(d.degree) + qualitySuffix(d.quality)
}

/** `key` null keeps the degrees abstract (roman numerals only). */
export function timelineOf(
  payload: Record<string, unknown>,
  key: string | null,
  chords: ViewChordEntry[] = (payload['chords'] ?? []) as ViewChordEntry[],
): TimelineChord[] {
  const fallback = beatsPerChordOf(payload)
  if (harmonyOf(payload) === 'chords') {
    return chords.map((c) => ({ label: c.name ?? '?', beats: c.beats ?? fallback }))
  }
  const mode = (payload['mode'] as string) ?? 'major'
  return ((payload['degrees'] ?? []) as DegreeEntry[]).map((d) => ({
    label: key ? resolveDegree(key, mode, d.degree, d.quality) : degreeLabel(d),
    ...(key && { detail: degreeLabel(d) }),
    beats: d.beats ?? fallback,
  }))
}
