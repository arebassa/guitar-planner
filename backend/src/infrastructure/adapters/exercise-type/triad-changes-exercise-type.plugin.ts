import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

/**
 * triad_changes stores only a reference to a TriadDrill library entity
 * (ADR-0070) — same convention as triad_shapes: no Functional Snapshot
 * expansion, the execution component resolves the drill live.
 */
export class TriadChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.TRIAD_CHANGES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('triad_changes payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('triad_changes payload version must be 1')
    }

    const triadDrillId = p['triadDrillId']
    if (typeof triadDrillId !== 'string' || triadDrillId.trim() === '') {
      fail('triadDrillId must be a non-empty string')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, triadDrillId: '' }
  }
}
