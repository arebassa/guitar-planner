import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type {
  ExerciseTypeDescriptor,
  ExerciseTypePlugin,
} from '../../../domain/ports/exercise-type.port.js'
import { array, exampleId, id, integer, object, oneOfValues } from './json-schema.js'
import { randomUUID } from 'crypto'
import {
  HARMONY,
  harmonyOf,
  invalidField,
  MAX_BEATS_PER_CHORD,
} from '../../../domain/model/chord-progression-exercise.js'
import { isProgressionKey } from '../../../domain/services/degree-resolver.js'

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
      throw invalidField('payload', 'chord_progression payload must be an object')
    }
    const p = payload as Record<string, unknown>
    const harmony = p['harmony']
    if (harmony !== undefined && harmony !== HARMONY.DEGREES && harmony !== HARMONY.CHORDS) {
      throw invalidField('harmony', 'must be one of: degrees, chords')
    }
    if (harmony !== undefined && p['version'] !== 2) {
      throw invalidField('version', 'a payload with "harmony" is version 2')
    }

    if (harmonyOf(p) === HARMONY.CHORDS) this.validateChords(p)
    else this.validateDegrees(p)

    if (typeof p['strummingPatternRef'] !== 'string' || !p['strummingPatternRef']) {
      throw invalidField('strummingPatternRef', 'must be a non-empty string')
    }

    // Version 1 always stated it; version 2 may leave it out.
    const generation = p['generationMode']
    if (
      (generation !== undefined || harmony === undefined) &&
      !VALID_GENERATION_MODES.includes(generation as (typeof VALID_GENERATION_MODES)[number])
    ) {
      throw invalidField('generationMode', `must be one of: ${VALID_GENERATION_MODES.join(', ')}`)
    }
  }

  private validateDegrees(p: Record<string, unknown>): void {
    if (!VALID_MODES.includes(p['mode'] as (typeof VALID_MODES)[number])) {
      throw invalidField('mode', `must be one of: ${VALID_MODES.join(', ')}`)
    }
    if (p['chords'] !== undefined) {
      throw invalidField('chords', 'only with harmony "chords"')
    }
    const key = p['key']
    if (key !== undefined && key !== null && !isProgressionKey(key)) {
      throw invalidField('key', `unknown key "${String(key)}"`)
    }
    this.entries(p, 'degrees').forEach((entry, index) => {
      const at = `degrees[${index}]`
      const degree = entry['degree']
      if (typeof degree !== 'number' || !Number.isInteger(degree) || degree < 1 || degree > 7) {
        throw invalidField(`${at}.degree`, 'degree must be an integer between 1 and 7', index)
      }
      if (!VALID_QUALITIES.includes(entry['quality'] as string)) {
        throw invalidField(
          `${at}.quality`,
          `quality must be one of: ${VALID_QUALITIES.join(', ')}`,
          index,
        )
      }
      this.validateBeats(entry, at, index)
    })
  }

  private validateChords(p: Record<string, unknown>): void {
    for (const field of ['degrees', 'mode', 'key']) {
      if (p[field] !== undefined) throw invalidField(field, 'not used with harmony "chords"')
    }
    const ids = new Set<string>()
    this.entries(p, 'chords').forEach((entry, index) => {
      const at = `chords[${index}]`
      if (typeof entry['chordId'] !== 'string' || !entry['chordId']) {
        throw invalidField(`${at}.chordId`, 'must be the id of a library chord', index)
      }
      const fingering = entry['fingeringId']
      if (fingering !== undefined && fingering !== null && typeof fingering !== 'string') {
        throw invalidField(`${at}.fingeringId`, 'must be a fingering id or null', index)
      }
      const own = entry['id']
      if (own !== undefined) {
        if (typeof own !== 'string' || !own || ids.has(own)) {
          throw invalidField(`${at}.id`, 'must be unique within the exercise', index)
        }
        ids.add(own)
      }
      this.validateBeats(entry, at, index)
    })
  }

  private entries(p: Record<string, unknown>, field: string): Record<string, unknown>[] {
    const list = p[field]
    if (!Array.isArray(list) || list.length === 0) {
      throw invalidField(field, `${field} must be a non-empty array`)
    }
    list.forEach((entry, index) => {
      if (typeof entry !== 'object' || entry === null) {
        throw invalidField(`${field}[${index}]`, 'must be an object', index)
      }
    })
    return list as Record<string, unknown>[]
  }

  private validateBeats(entry: Record<string, unknown>, at: string, index: number): void {
    const beats = entry['beats']
    if (beats === undefined) return
    if (
      !Number.isInteger(beats) ||
      (beats as number) < 1 ||
      (beats as number) > MAX_BEATS_PER_CHORD
    ) {
      throw invalidField(
        `${at}.beats`,
        `must be a whole number from 1 to ${MAX_BEATS_PER_CHORD}`,
        index,
      )
    }
  }

  /** Each chord appearance gets its own identity; clients may omit it. */
  normalizePayload(payload: Record<string, unknown>): Record<string, unknown> {
    if (harmonyOf(payload) !== HARMONY.CHORDS) return payload
    return {
      ...payload,
      chords: (payload['chords'] as Record<string, unknown>[]).map((entry) => ({
        ...entry,
        id: entry['id'] ?? randomUUID(),
        fingeringId: entry['fingeringId'] ?? null,
      })),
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
    const beats = {
      ...integer(1, MAX_BEATS_PER_CHORD),
      description: 'Pulses of this appearance. Omit to inherit overrides.beatsPerChord (4).',
    }
    const descriptor = withOverrides(CHORD_PROGRESSION_CONFIG, {
      description:
        'A chord accompaniment with a library strumming pattern. Two harmonies: "chords" (version 2: library chords in order, each with its own duration; use it for a real song) or "degrees" (scale degrees of a mode, transposable). A pulse is one beat of the pattern grid: the quarter note in 2/4, 3/4 and 4/4; in 6/8 each of the six counted eighths. BPM counts pulses and the exercise or variation `bpm` sets it (60 when omitted). A variation may replace the pattern (strummingPatternId, same time signature) and the bpm, never the chords. Check the result with get_effective_config.',
      payloadSchema: {
        type: 'object',
        required: ['strummingPatternRef'],
        properties: {
          version: { enum: [1, 2] },
          harmony: oneOfValues(HARMONY.DEGREES, HARMONY.CHORDS),
          chords: array(
            object(['chordId'], {
              id: id('Identity of the appearance; assigned when omitted'),
              chordId: id('Id of a library chord'),
              fingeringId: { type: ['string', 'null'], description: 'Fingering of that chord' },
              beats,
            }),
            1,
          ),
          mode: oneOfValues(...VALID_MODES),
          degrees: array(
            object(['degree', 'quality'], {
              degree: integer(1, 7),
              quality: oneOfValues(...VALID_QUALITIES),
              beats,
            }),
            1,
          ),
          key: { type: ['string', 'null'], description: 'degrees: optional initial key, e.g. G' },
          strummingPatternRef: id('Id of a strumming pattern'),
          generationMode: oneOfValues(...VALID_GENERATION_MODES),
          randomConstraints: { type: ['object', 'null'] },
        },
        anyOf: [
          { required: ['version', 'harmony', 'chords'] },
          { required: ['version', 'mode', 'degrees', 'generationMode'] },
        ],
      },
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
      alternativeExample: {
        version: 2,
        harmony: 'chords',
        chords: [
          { chordId: exampleId('chord'), beats: 4 },
          { chordId: exampleId('chord'), fingeringId: exampleId('chord_fingering'), beats: 2 },
        ],
        strummingPatternRef: exampleId('strumming_pattern'),
      },
      payloadRequired: true,
      references: [
        { path: 'strummingPatternRef', kind: 'strumming_pattern' },
        { path: 'chords[].chordId', kind: 'chord' },
        { path: 'chords[].fingeringId', kind: 'chord_fingering', parentPath: 'chords[].chordId' },
      ],
    })
    return {
      ...descriptor,
      variationPayloadSchema: {
        ...(descriptor.variationPayloadSchema as Record<string, unknown>),
        required: ['version'],
        properties: {
          ...(descriptor.variationPayloadSchema as { properties: object }).properties,
          strummingPatternId: { type: ['string', 'null'] },
          key: { type: ['string', 'null'] },
        },
      },
    }
  }
}
