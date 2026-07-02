import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

export class FretboardSweepExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.FRETBOARD_SWEEP

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('fretboard_sweep payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('fretboard_sweep payload version must be 1')
    }

    const sweepDrillId = p['sweepDrillId']
    if (typeof sweepDrillId !== 'string' || sweepDrillId.trim() === '') {
      fail('sweepDrillId must be a non-empty string')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, sweepDrillId: '' }
  }
}
