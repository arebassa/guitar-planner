import type { Type } from '@angular/core'

export const EXERCISE_TYPES = [
  'free',
  'strumming',
  'scales',
  'chord_progression',
  'chord_changes',
  'repertoire',
  'fretboard_notes',
  'fretboard_sweep',
  'degree_changes',
  'sight_reading',
] as const

export type ExerciseType = (typeof EXERCISE_TYPES)[number]

export interface ExerciseTypePlugin {
  readonly typeId: string
  defaultPayload(): Record<string, unknown>
  /** Angular component to render the payload in screen contexts (detail, practice card). Receives `payload: Record<string, unknown>` as input. */
  readonly screenComponent?: Type<unknown>
  /** Angular component to render the payload in print/PDF contexts. Receives `payload: Record<string, unknown>` as input. */
  readonly pdfComponent?: Type<unknown>
}

export interface ExerciseTypeRegistry {
  register(plugin: ExerciseTypePlugin): void
  resolve(typeId: string): ExerciseTypePlugin | undefined
}
