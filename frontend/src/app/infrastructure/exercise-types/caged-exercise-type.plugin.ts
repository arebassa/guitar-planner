import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { CagedExecutionComponent } from './caged-execution.component'

export const CAGED_TYPE_ID = 'caged' as const

/**
 * Registry plugin for `caged`. Static screen/PDF renderer are still deferred
 * follow-up work (see ADR-0054) — execution component added in issue #431.
 */
export class CagedExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = CAGED_TYPE_ID
  readonly executionComponent = CagedExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      chordId: '',
      selectedShapes: [],
      sequenceType: 'fixed',
      advanceMode: 'bpm',
      beatsPerShape: 4,
    }
  }
}
