import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { object, version } from './json-schema.js'

export class RepertoireExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.REPERTOIRE

  validatePayload(_payload: unknown): void {
    // repertoire payload validation deferred to the repertoire plugin slice
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1 }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description:
        'A piece being learned. Its data are exercise fields (title, artistComposer, section, pieceStatusKey, currentBpm, targetBpm), not payload.',
      payloadSchema: object([], { version: version(1) }),
      example: { version: 1 },
      payloadRequired: false,
      references: [],
    }
  }
}
