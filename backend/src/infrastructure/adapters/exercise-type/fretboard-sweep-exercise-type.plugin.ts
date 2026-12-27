import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { id, object, version, exampleId } from './json-schema.js'

import { FRETBOARD_SWEEP_CONFIG } from '../../../domain/model/sweep-config.js'
import { overridesOf, overridesSchema } from '../../../domain/model/overridable-config.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

export class FretboardSweepExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.FRETBOARD_SWEEP

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('fretboard_sweep payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('fretboard_sweep payload version must be 1')
    }

    const sweepDrillId = p['sweepDrillId']
    if (typeof sweepDrillId !== 'string' || sweepDrillId.trim() === '') {
      fail('sweepDrillId must be a non-empty string')
    }

    overridesOf(FRETBOARD_SWEEP_CONFIG, p)
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, sweepDrillId: '' }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Find the same notes across strings, as configured by a sweep drill.',
      payloadSchema: object(['version', 'sweepDrillId'], {
        version: version(1),
        sweepDrillId: id('Id of a sweep_drill'),
        overrides: overridesSchema(FRETBOARD_SWEEP_CONFIG),
      }),
      variationPayloadSchema: object(['version', 'overrides'], {
        version: version(1),
        overrides: overridesSchema(FRETBOARD_SWEEP_CONFIG),
      }),
      example: { version: 1, sweepDrillId: exampleId('sweep_drill') },
      payloadRequired: true,
      references: [{ path: 'sweepDrillId', kind: 'sweep_drill' }],
    }
  }
}
