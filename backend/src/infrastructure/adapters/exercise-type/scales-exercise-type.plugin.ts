import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { exampleId, id, nullableString, object, oneOfValues, version } from './json-schema.js'

const DISPLAY_MODES = ['empty', 'note', 'interval', 'finger'] as const
const DIRECTIONS = ['ascending', 'descending', 'both'] as const

export class ScalesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.SCALES

  validatePayload(payload: unknown): void {
    const p = payload as Record<string, unknown>
    if (!p || typeof p !== 'object') {
      throw Object.assign(new Error('scales payload must be an object'), { status: 422 })
    }
    if (!p['scaleId'] || typeof p['scaleId'] !== 'string') {
      throw Object.assign(new Error('scaleId is required'), { status: 422 })
    }
    if (p['scaleFingerId'] !== null && typeof p['scaleFingerId'] !== 'string') {
      throw Object.assign(new Error('scaleFingerId must be a string or null'), { status: 422 })
    }
    if (!(DISPLAY_MODES as readonly string[]).includes(p['displayMode'] as string)) {
      throw Object.assign(new Error(`Invalid displayMode: ${p['displayMode']}`), { status: 422 })
    }
    if (!(DIRECTIONS as readonly string[]).includes(p['direction'] as string)) {
      throw Object.assign(new Error(`Invalid direction: ${p['direction']}`), { status: 422 })
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      scaleId: '',
      scaleFingerId: null,
      displayMode: 'note',
      direction: 'both',
    }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Practise a scale from the library, optionally in one fingering.',
      payloadSchema: object(['version', 'scaleId', 'scaleFingerId', 'displayMode', 'direction'], {
        version: version(1),
        scaleId: id('Id of a scale'),
        scaleFingerId: {
          ...nullableString,
          description: 'Id of a fingering of that scale, or null',
        },
        displayMode: oneOfValues(...DISPLAY_MODES),
        direction: oneOfValues(...DIRECTIONS),
      }),
      example: {
        version: 1,
        scaleId: exampleId('scale'),
        scaleFingerId: null,
        displayMode: 'note',
        direction: 'both',
      },
      payloadRequired: true,
      references: [
        { path: 'scaleId', kind: 'scale' },
        { path: 'scaleFingerId', kind: 'scale_fingering', parentPath: 'scaleId' },
      ],
    }
  }
}
