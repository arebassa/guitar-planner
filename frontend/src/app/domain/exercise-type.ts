import type { Type } from '@angular/core'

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
