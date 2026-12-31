/** How the harmony of a `chord_progression` Exercise is written (ADR-0085). */
export const HARMONY = {
  /** Scale degrees of a mode, resolved in a key chosen when playing. */
  DEGREES: 'degrees',
  /** Library chords, exactly as chosen. */
  CHORDS: 'chords',
} as const

export type Harmony = (typeof HARMONY)[keyof typeof HARMONY]

export const DEFAULT_BEATS_PER_CHORD = 4
export const MAX_BEATS_PER_CHORD = 64
/** Tempo used when neither the Exercise nor the Variation state one. */
export const DEFAULT_PROGRESSION_BPM = 60

export interface ChordEntry {
  /** Identity of this appearance: the same chord may appear several times. */
  id: string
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

export function harmonyOf(payload: Record<string, unknown> | undefined): Harmony {
  return payload?.['harmony'] === HARMONY.CHORDS ? HARMONY.CHORDS : HARMONY.DEGREES
}

/** A 422 that names the field and, for a list entry, its position (from 1). */
export function invalidField(field: string, message: string, index?: number): Error {
  return Object.assign(new Error(`${field}: ${message}`), {
    status: 422,
    field,
    ...(index !== undefined && { position: index + 1 }),
  })
}
