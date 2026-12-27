import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { id, object, version, exampleId } from './json-schema.js'
import { FRETBOARD_NOTES_CONFIG } from '../../../domain/model/fretboard-notes-config.js'
import { overridesOf, overridesSchema } from '../../../domain/model/overridable-config.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

/**
 * fretboard_notes stores only a reference to a FretboardDrill library entity
 * (ADR-0023 / ADR-0033). The full drill configuration lives in the drill and
 * is frozen into the Functional Snapshot at practice-generation time — see
 * GeneratePractice, which expands `fretboardDrillId` into the snapshot payload.
 */
export class FretboardNotesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.FRETBOARD_NOTES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('fretboard_notes payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('fretboard_notes payload version must be 1')
    }

    const fretboardDrillId = p['fretboardDrillId']
    if (typeof fretboardDrillId !== 'string' || fretboardDrillId.trim() === '') {
      fail('fretboardDrillId must be a non-empty string')
    }

    overridesOf(FRETBOARD_NOTES_CONFIG, p)
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, fretboardDrillId: '' }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Identify notes on the fretboard, as configured by a fretboard drill.',
      payloadSchema: object(['version', 'fretboardDrillId'], {
        version: version(1),
        fretboardDrillId: id('Id of a fretboard_drill'),
        overrides: overridesSchema(FRETBOARD_NOTES_CONFIG),
      }),
      variationPayloadSchema: object(['version', 'overrides'], {
        version: version(1),
        overrides: overridesSchema(FRETBOARD_NOTES_CONFIG),
      }),
      example: { version: 1, fretboardDrillId: exampleId('fretboard_drill') },
      payloadRequired: true,
      references: [{ path: 'fretboardDrillId', kind: 'fretboard_drill' }],
    }
  }
}
