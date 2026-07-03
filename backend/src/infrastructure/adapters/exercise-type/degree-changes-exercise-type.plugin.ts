import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

export class DegreeChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.DEGREE_CHANGES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('degree_changes payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('degree_changes payload version must be 1')
    }

    const degreesDrillId = p['degreesDrillId']
    if (typeof degreesDrillId !== 'string' || degreesDrillId.trim() === '') {
      fail('degreesDrillId must be a non-empty string')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, degreesDrillId: '' }
  }
}
