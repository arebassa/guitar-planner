import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

const VALID_SEQUENCE_TYPES = new Set(['sequential', 'random'])
const VALID_GENERATION_MODES = new Set(['fixed', 'random'])

export class ChordChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.CHORD_CHANGES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      throw Object.assign(new Error('chord_changes payload must be an object'), { status: 422 })
    }
    const p = payload as Record<string, unknown>

    if (!Array.isArray(p['chords']) || (p['chords'] as unknown[]).length < 2) {
      throw Object.assign(new Error('chord_changes requires at least 2 chords'), { status: 422 })
    }
    for (const item of p['chords'] as unknown[]) {
      if (
        typeof item !== 'object' ||
        item === null ||
        typeof (item as Record<string, unknown>)['chordId'] !== 'string'
      ) {
        throw Object.assign(
          new Error('chord_changes chords must be objects with chordId and optional fingeringId'),
          { status: 422 },
        )
      }
    }

    if (!VALID_SEQUENCE_TYPES.has(p['sequenceType'] as string)) {
      throw Object.assign(new Error('sequenceType must be "sequential" or "random"'), {
        status: 422,
      })
    }

    if (!VALID_GENERATION_MODES.has(p['generationMode'] as string)) {
      throw Object.assign(new Error('generationMode must be "fixed" or "random"'), { status: 422 })
    }

    if (p['generationMode'] === 'fixed') {
      if (!Array.isArray(p['sequence']) || (p['sequence'] as unknown[]).length === 0) {
        throw Object.assign(new Error('fixed generationMode requires a non-empty sequence array'), {
          status: 422,
        })
      }
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      chords: [],
      sequenceType: 'sequential',
      generationMode: 'random',
      sequence: null,
      randomConstraints: null,
    }
  }
}
