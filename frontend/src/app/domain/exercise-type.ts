import type { EventEmitter, Type } from '@angular/core'
import type { ExecutionKeybindings } from './user-settings'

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

/**
 * Contract every exercise-type execution component implements. Self-sufficient:
 * given just `payload` (plus the exercise-level `bpm`/`keybindings`), the
 * component loads any referenced data itself (drill, scale...) via injected
 * services — the same convention `screenComponent`/`pdfComponent` already
 * follow. Owns its own "finish" trigger and emits `completed` when the user is
 * done; `practice-execution-page` only shows the rating/notes form and its
 * generic "Hecho" submit action after that. See ADR-0042.
 */
export interface ExerciseExecutionComponent {
  payload: Record<string, unknown>
  bpm?: number | null
  keybindings?: ExecutionKeybindings | null
  /** Emits when the user finishes practicing. Carries whether the success
   *  criterion was met when the component can auto-evaluate it, `null`
   *  otherwise (criterion is then confirmed manually via the shared widget). */
  readonly completed: EventEmitter<boolean | null>
}

export interface ExerciseTypePlugin {
  readonly typeId: string
  defaultPayload(): Record<string, unknown>
  /** Angular component to render the payload in screen contexts (detail, practice card). Receives `payload: Record<string, unknown>` as input. */
  readonly screenComponent?: Type<unknown>
  /** Angular component to render the payload in print/PDF contexts. Receives `payload: Record<string, unknown>` as input. */
  readonly pdfComponent?: Type<unknown>
  /** Angular component driving practice execution. Implements {@link ExerciseExecutionComponent}. */
  readonly executionComponent?: Type<ExerciseExecutionComponent>
}

export interface ExerciseTypeRegistry {
  register(plugin: ExerciseTypePlugin): void
  resolve(typeId: string): ExerciseTypePlugin | undefined
}
