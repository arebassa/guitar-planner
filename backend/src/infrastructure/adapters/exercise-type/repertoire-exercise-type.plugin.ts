import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

export class RepertoireExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.REPERTOIRE

  validatePayload(_payload: unknown): void {
    // repertoire payload validation deferred to the repertoire plugin slice
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1 }
  }
}
