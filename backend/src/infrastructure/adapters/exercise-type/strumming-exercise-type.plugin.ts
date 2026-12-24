import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { exampleId, id, object, version } from './json-schema.js'

const VALID_TIME_SIGNATURES = new Set(['4/4', '3/4', '2/4', '6/8'])
const VALID_SUBDIVISIONS = new Set(['eighth', 'sixteenth'])
const VALID_GENERATION_MODES = new Set(['fixed', 'random'])
const VALID_STROKES = new Set(['down', 'up', 'muted', 'accent_down', 'accent_up', 'rest'])

export class StrummingExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.STRUMMING

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      throw Object.assign(new Error('strumming payload must be an object'), { status: 422 })
    }
    const p = payload as Record<string, unknown>

    // v2: references a StrummingPattern library entity by ID
    if (p['version'] === 2) {
      if (typeof p['strummingPatternId'] !== 'string' || !p['strummingPatternId']) {
        throw Object.assign(new Error('strummingPatternId must be a non-empty string'), {
          status: 422,
        })
      }
      return
    }

    // v1: embedded pattern data (legacy / backward compat)
    if (!VALID_TIME_SIGNATURES.has(p['timeSignature'] as string)) {
      throw Object.assign(
        new Error(`timeSignature must be one of: ${[...VALID_TIME_SIGNATURES].join(', ')}`),
        { status: 422 },
      )
    }

    if (!VALID_SUBDIVISIONS.has(p['subdivision'] as string)) {
      throw Object.assign(
        new Error(`subdivision must be one of: ${[...VALID_SUBDIVISIONS].join(', ')}`),
        { status: 422 },
      )
    }

    const bars = p['bars']
    if (typeof bars !== 'number' || bars < 1 || bars > 8 || !Number.isInteger(bars)) {
      throw Object.assign(new Error('bars must be an integer between 1 and 8'), { status: 422 })
    }

    if (!VALID_GENERATION_MODES.has(p['generationMode'] as string)) {
      throw Object.assign(new Error('generationMode must be "fixed" or "random"'), { status: 422 })
    }

    if (!Array.isArray(p['pattern'])) {
      throw Object.assign(new Error('pattern must be an array'), { status: 422 })
    }

    for (const cell of p['pattern'] as unknown[]) {
      if (typeof cell !== 'object' || cell === null) {
        throw Object.assign(new Error('each pattern cell must be an object'), { status: 422 })
      }
      const c = cell as Record<string, unknown>
      if (typeof c['beat'] !== 'number') {
        throw Object.assign(new Error('pattern cell beat must be a number'), { status: 422 })
      }
      if (!VALID_STROKES.has(c['stroke'] as string)) {
        throw Object.assign(
          new Error(`pattern cell stroke must be one of: ${[...VALID_STROKES].join(', ')}`),
          { status: 422 },
        )
      }
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      timeSignature: '4/4',
      subdivision: 'sixteenth',
      bars: 1,
      generationMode: 'fixed',
      pattern: [],
      randomConstraints: null,
    }
  }

  describe(): ExerciseTypeDescriptor {
    return {
      description: 'Play a strumming pattern from the library.',
      payloadSchema: object(['version', 'strummingPatternId'], {
        version: version(2),
        strummingPatternId: id('Id of a strumming pattern'),
      }),
      example: { version: 2, strummingPatternId: exampleId('strumming_pattern') },
      payloadRequired: true,
      references: [{ path: 'strummingPatternId', kind: 'strumming_pattern' }],
    }
  }
}
