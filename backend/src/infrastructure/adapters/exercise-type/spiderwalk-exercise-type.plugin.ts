import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { id, object, version, exampleId } from './json-schema.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

export class SpiderwalkExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.SPIDERWALK

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('spiderwalk payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('spiderwalk payload version must be 1')
    }

    const spiderwalkDrillId = p['spiderwalkDrillId']
    if (typeof spiderwalkDrillId !== 'string' || spiderwalkDrillId.trim() === '') {
      fail('spiderwalkDrillId must be a non-empty string')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, spiderwalkDrillId: '' }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Finger independence pattern defined by a spiderwalk drill.',
      payloadSchema: object(['version', 'spiderwalkDrillId'], {
        version: version(1),
        spiderwalkDrillId: id('Id of a spiderwalk_drill'),
      }),
      example: { version: 1, spiderwalkDrillId: exampleId('spiderwalk_drill') },
      payloadRequired: true,
      references: [{ path: 'spiderwalkDrillId', kind: 'spiderwalk_drill' }],
    }
  }
}
