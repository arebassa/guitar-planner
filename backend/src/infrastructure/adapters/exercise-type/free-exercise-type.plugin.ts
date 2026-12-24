import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { object, version } from './json-schema.js'

export class FreeExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.FREE

  validatePayload(_payload: unknown): void {
    // free type accepts any payload
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1 }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Any exercise explained in its instructions; needs no configuration.',
      payloadSchema: object([], { version: version(1) }),
      example: { version: 1 },
      payloadRequired: false,
      references: [],
    }
  }
}
