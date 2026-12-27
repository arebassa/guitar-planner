import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { id, object, version, exampleId, oneOfValues } from './json-schema.js'

import { TRIAD_SHAPES_CONFIG } from '../../../domain/model/triad-shapes-config.js'
import { overridesOf, overridesSchema } from '../../../domain/model/overridable-config.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

/**
 * triad_shapes stores only a reference to a TriadShapeDrill library entity
 * (ADR-0070) — the full filter pool lives in the drill and is resolved live
 * at execution time (drillService.getById), not expanded into a Functional
 * Snapshot — same convention as fretboard_sweep/spiderwalk, not
 * fretboard_notes' snapshot-expansion approach.
 */
export class TriadShapesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.TRIAD_SHAPES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('triad_shapes payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('triad_shapes payload version must be 1')
    }

    const triadShapeDrillId = p['triadShapeDrillId']
    if (typeof triadShapeDrillId !== 'string' || triadShapeDrillId.trim() === '') {
      fail('triadShapeDrillId must be a non-empty string')
    }

    overridesOf(TRIAD_SHAPES_CONFIG, p)
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, triadShapeDrillId: '' }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Practise triad shapes from a triad shape drill.',
      payloadSchema: object(['version', 'triadShapeDrillId'], {
        version: version(1),
        triadShapeDrillId: id('Id of a triad_shape_drill'),
        labelMode: oneOfValues('note', 'interval'),
        viewScope: oneOfValues('current', 'sequence'),
        overrides: overridesSchema(TRIAD_SHAPES_CONFIG),
      }),
      variationPayloadSchema: object(['version', 'overrides'], {
        version: version(1),
        overrides: overridesSchema(TRIAD_SHAPES_CONFIG),
      }),
      example: { version: 1, triadShapeDrillId: exampleId('triad_shape_drill') },
      payloadRequired: true,
      references: [{ path: 'triadShapeDrillId', kind: 'triad_shape_drill' }],
    }
  }
}
