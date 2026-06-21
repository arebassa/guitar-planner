import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

export class ChordProgressionExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.CHORD_PROGRESSION

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      throw Object.assign(new Error('chord_progression payload must be an object'), { status: 422 })
    }
    const p = payload as Record<string, unknown>
    if (typeof p['chordProgressionId'] !== 'string' || !p['chordProgressionId']) {
      throw Object.assign(new Error('chordProgressionId must be a non-empty string'), {
        status: 422,
      })
    }
  }

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      chordProgressionId: null,
    }
  }
}
