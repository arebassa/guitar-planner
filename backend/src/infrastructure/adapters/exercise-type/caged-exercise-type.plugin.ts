import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { array, exampleId, id, integer, object, oneOfValues, version } from './json-schema.js'
import type { CagedShapeLetter } from '../../../domain/model/chord-fingering.entity.js'

const CAGED_SHAPE_LETTERS: readonly CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D']
const SEQUENCE_TYPES = ['fixed', 'custom', 'random'] as const
const ADVANCE_MODES = ['bpm', 'manual'] as const

import { CAGED_CONFIG } from '../../../domain/model/tempo-configs.js'
import { withOverrides } from './with-overrides.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

function isShapeLetterArray(value: unknown): value is CagedShapeLetter[] {
  return (
    Array.isArray(value) &&
    value.every((v) => (CAGED_SHAPE_LETTERS as readonly string[]).includes(v as string))
  )
}

export class CagedExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.CAGED

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('caged payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('caged payload version must be 1')
    }

    if (typeof p['chordId'] !== 'string' || p['chordId'].trim() === '') {
      fail('chordId must be a non-empty string')
    }

    if (!isShapeLetterArray(p['selectedShapes']) || p['selectedShapes'].length === 0) {
      fail('selectedShapes must be a non-empty array of CAGED shape letters')
    }
    const selectedShapes = p['selectedShapes'] as CagedShapeLetter[]
    if (new Set(selectedShapes).size !== selectedShapes.length) {
      fail('selectedShapes must not contain duplicates')
    }

    if (!(SEQUENCE_TYPES as readonly string[]).includes(p['sequenceType'] as string)) {
      fail(`Invalid sequenceType: ${p['sequenceType']}`)
    }

    if (p['sequenceType'] === 'custom') {
      if (!isShapeLetterArray(p['customOrder'])) {
        fail('customOrder must be an array of CAGED shape letters when sequenceType is "custom"')
      }
      const customOrder = p['customOrder'] as CagedShapeLetter[]
      const sameElements =
        customOrder.length === selectedShapes.length &&
        new Set(customOrder).size === new Set(selectedShapes).size &&
        selectedShapes.every((s) => customOrder.includes(s))
      if (!sameElements) {
        fail('customOrder must contain exactly the same shapes as selectedShapes')
      }
    }

    if (!(ADVANCE_MODES as readonly string[]).includes(p['advanceMode'] as string)) {
      fail(`Invalid advanceMode: ${p['advanceMode']}`)
    }

    if (!Number.isInteger(p['beatsPerShape']) || (p['beatsPerShape'] as number) < 1) {
      fail('beatsPerShape must be an integer of at least 1')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      chordId: '',
      selectedShapes: [],
      sequenceType: 'fixed',
      customOrder: null,
      advanceMode: 'manual',
      beatsPerShape: 4,
    }
  }

  describe(): ExerciseTypeDescriptor {
    return withOverrides(
      CAGED_CONFIG,
      {
        description:
          'Walk one chord through its CAGED shapes. The chord needs fingerings for the selected shapes.',
        payloadSchema: {
          ...object(
            [
              'version',
              'chordId',
              'selectedShapes',
              'sequenceType',
              'advanceMode',
              'beatsPerShape',
            ],
            {
              version: version(1),
              chordId: id('Id of a chord'),
              selectedShapes: {
                ...array(oneOfValues(...CAGED_SHAPE_LETTERS), 1),
                uniqueItems: true,
              },
              sequenceType: oneOfValues(...SEQUENCE_TYPES),
              customOrder: {
                type: ['array', 'null'],
                description: 'Only for sequenceType custom: the selected shapes in playing order',
              },
              advanceMode: oneOfValues(...ADVANCE_MODES),
              beatsPerShape: integer(1),
            },
          ),
          if: { properties: { sequenceType: { const: 'custom' } } },
          then: { required: ['customOrder'] },
        },
        example: {
          version: 1,
          chordId: exampleId('chord'),
          selectedShapes: ['C', 'A'],
          sequenceType: 'fixed',
          advanceMode: 'manual',
          beatsPerShape: 4,
        },
        payloadRequired: true,
        references: [{ path: 'chordId', kind: 'chord' }],
      },
      { variationOnly: true },
    )
  }
}
