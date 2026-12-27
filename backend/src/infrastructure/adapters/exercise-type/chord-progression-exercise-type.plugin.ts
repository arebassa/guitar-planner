import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { array, exampleId, id, integer, object, oneOfValues, version } from './json-schema.js'

const VALID_MODES = ['major', 'minor'] as const
const VALID_QUALITIES = [
  'major',
  'minor',
  'diminished',
  'augmented',
  'dominant7',
  'major7',
  'minor7',
]
const VALID_GENERATION_MODES = ['fixed', 'random'] as const

import { CHORD_PROGRESSION_CONFIG } from '../../../domain/model/tempo-configs.js'
import { withOverrides } from './with-overrides.js'

export class ChordProgressionExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.CHORD_PROGRESSION

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      throw Object.assign(new Error('chord_progression payload must be an object'), { status: 422 })
    }
    const p = payload as Record<string, unknown>

    if (!VALID_MODES.includes(p['mode'] as (typeof VALID_MODES)[number])) {
      throw Object.assign(new Error(`mode must be one of: ${VALID_MODES.join(', ')}`), {
        status: 422,
      })
    }

    if (!Array.isArray(p['degrees']) || p['degrees'].length === 0) {
      throw Object.assign(new Error('degrees must be a non-empty array'), { status: 422 })
    }

    for (const d of p['degrees'] as unknown[]) {
      if (typeof d !== 'object' || d === null) {
        throw Object.assign(new Error('each degree entry must be an object'), { status: 422 })
      }
      const entry = d as Record<string, unknown>
      if (
        typeof entry['degree'] !== 'number' ||
        !Number.isInteger(entry['degree']) ||
        entry['degree'] < 1 ||
        entry['degree'] > 7
      ) {
        throw Object.assign(new Error('degree must be an integer between 1 and 7'), { status: 422 })
      }
      if (!VALID_QUALITIES.includes(entry['quality'] as string)) {
        throw Object.assign(new Error(`quality must be one of: ${VALID_QUALITIES.join(', ')}`), {
          status: 422,
        })
      }
    }

    if (typeof p['strummingPatternRef'] !== 'string' || !p['strummingPatternRef']) {
      throw Object.assign(new Error('strummingPatternRef must be a non-empty string'), {
        status: 422,
      })
    }

    if (
      !VALID_GENERATION_MODES.includes(
        p['generationMode'] as (typeof VALID_GENERATION_MODES)[number],
      )
    ) {
      throw Object.assign(
        new Error(`generationMode must be one of: ${VALID_GENERATION_MODES.join(', ')}`),
        { status: 422 },
      )
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      mode: 'minor',
      degrees: [],
      strummingPatternRef: null,
      generationMode: 'fixed',
      randomConstraints: null,
    }
  }

  describe(): ExerciseTypeDescriptor {
    return withOverrides(CHORD_PROGRESSION_CONFIG, {
      description: 'Play a degree progression in any key with a library strumming pattern.',
      payloadSchema: object(
        ['version', 'mode', 'degrees', 'strummingPatternRef', 'generationMode'],
        {
          version: version(1),
          mode: oneOfValues(...VALID_MODES),
          degrees: array(
            object(['degree', 'quality'], {
              degree: integer(1, 7),
              quality: oneOfValues(...VALID_QUALITIES),
            }),
            1,
          ),
          strummingPatternRef: id('Id of a strumming pattern'),
          generationMode: oneOfValues(...VALID_GENERATION_MODES),
          randomConstraints: { type: ['object', 'null'] },
        },
      ),
      example: {
        version: 1,
        mode: 'major',
        degrees: [
          { degree: 1, quality: 'major' },
          { degree: 5, quality: 'major' },
        ],
        strummingPatternRef: exampleId('strumming_pattern'),
        generationMode: 'fixed',
        randomConstraints: null,
      },
      payloadRequired: true,
      references: [{ path: 'strummingPatternRef', kind: 'strumming_pattern' }],
    })
  }
}
