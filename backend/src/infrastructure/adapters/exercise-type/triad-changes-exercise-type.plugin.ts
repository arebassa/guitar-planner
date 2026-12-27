import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { id, object, version, exampleId, oneOfValues } from './json-schema.js'

import { CHORD_DRILL_CONFIG } from '../../../domain/model/tempo-configs.js'
import { withOverrides } from './with-overrides.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

/**
 * triad_changes stores only a reference to a TriadDrill library entity
 * (ADR-0070) — same convention as triad_shapes: no Functional Snapshot
 * expansion, the execution component resolves the drill live.
 */
export class TriadChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.TRIAD_CHANGES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('triad_changes payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('triad_changes payload version must be 1')
    }

    const triadDrillId = p['triadDrillId']
    if (typeof triadDrillId !== 'string' || triadDrillId.trim() === '') {
      fail('triadDrillId must be a non-empty string')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, triadDrillId: '' }
  }

  describe(): ExerciseTypeDescriptor {
    return withOverrides(CHORD_DRILL_CONFIG, {
      description: 'Change between the triads of a triad drill.',
      payloadSchema: object(['version', 'triadDrillId'], {
        version: version(1),
        triadDrillId: id('Id of a triad_drill'),
        labelMode: oneOfValues('note', 'interval'),
        viewScope: oneOfValues('current', 'sequence'),
      }),
      example: { version: 1, triadDrillId: exampleId('triad_drill') },
      payloadRequired: true,
      references: [{ path: 'triadDrillId', kind: 'triad_drill' }],
    })
  }
}
