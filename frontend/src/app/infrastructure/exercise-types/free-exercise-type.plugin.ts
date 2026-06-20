import type { ExerciseTypePlugin } from '../../domain/exercise-type'

export const FREE_TYPE_ID = 'free' as const

export class FreeExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = FREE_TYPE_ID

  defaultPayload(): Record<string, unknown> {
    return { version: 1 }
  }
}
