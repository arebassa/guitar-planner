import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

export class FreeExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.FREE

  validatePayload(_payload: unknown): void {
    // free type accepts any payload
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1 }
  }
}
