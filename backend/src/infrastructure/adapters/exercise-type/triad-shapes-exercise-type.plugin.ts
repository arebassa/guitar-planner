import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

/**
 * triad_shapes stores only a reference to a TriadShapeDrill library entity
 * (ADR-0070) — the full filter pool lives in the drill and is resolved live
 * at execution time (drillService.getById), not expanded into a Functional
 * Snapshot — same convention as fretboard_sweep/spiderwalk, not
 * fretboard_notes' snapshot-expansion approach.
 */
export class TriadShapesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.TRIAD_SHAPES

  validatePayload(payload: unknown): void {
    if (typeof payload !== 'object' || payload === null) {
      fail('triad_shapes payload must be an object')
    }
    const p = payload as Record<string, unknown>

    if (p['version'] !== 1) {
      fail('triad_shapes payload version must be 1')
    }

    const triadShapeDrillId = p['triadShapeDrillId']
    if (typeof triadShapeDrillId !== 'string' || triadShapeDrillId.trim() === '') {
      fail('triadShapeDrillId must be a non-empty string')
    }
  }

  defaultPayload(): Record<string, unknown> {
    return { version: 1, triadShapeDrillId: '' }
  }
}
