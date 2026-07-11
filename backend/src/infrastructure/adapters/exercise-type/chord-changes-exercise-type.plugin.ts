import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

const VALID_SEQUENCE_TYPES = new Set(['sequential', 'random'])
const VALID_GENERATION_MODES = new Set(['fixed', 'random'])

function isChordRef(item: unknown): boolean {
  return (
    typeof item === 'object' &&
    item !== null &&
    typeof (item as Record<string, unknown>)['chordId'] === 'string'
  )
}

export class ChordChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.CHORD_CHANGES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      throw Object.assign(new Error('chord_changes payload must be an object'), { status: 422 })
    }
    const p = payload as Record<string, unknown>

    if (!VALID_SEQUENCE_TYPES.has(p['sequenceType'] as string)) {
      throw Object.assign(new Error('sequenceType must be "sequential" or "random"'), {
        status: 422,
      })
    }

    if (!VALID_GENERATION_MODES.has(p['generationMode'] as string)) {
      throw Object.assign(new Error('generationMode must be "fixed" or "random"'), { status: 422 })
    }

    if (p['generationMode'] === 'random') {
      // The pool of chords the random generator draws from — required in this mode.
      if (!Array.isArray(p['chords']) || (p['chords'] as unknown[]).length < 2) {
        throw Object.assign(new Error('chord_changes requires at least 2 chords'), { status: 422 })
      }
      for (const item of p['chords'] as unknown[]) {
        if (!isChordRef(item)) {
          throw Object.assign(
            new Error('chord_changes chords must be objects with chordId and optional fingeringId'),
            { status: 422 },
          )
        }
      }
    } else {
      // Fixed mode: the explicit ordered sequence is the source of truth, with a
      // fingering per position (repeats allowed) — the pool is not used.
      if (!Array.isArray(p['sequence']) || (p['sequence'] as unknown[]).length < 2) {
        throw Object.assign(
          new Error('fixed generationMode requires a sequence array with at least 2 entries'),
          { status: 422 },
        )
      }
      for (const item of p['sequence'] as unknown[]) {
        if (!isChordRef(item)) {
          throw Object.assign(
            new Error(
              'chord_changes sequence entries must be objects with chordId and optional fingeringId',
            ),
            { status: 422 },
          )
        }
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
