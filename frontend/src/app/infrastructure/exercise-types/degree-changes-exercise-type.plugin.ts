import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { DegreeChangesExecutionComponent } from './degree-changes-execution.component'

export const DEGREE_CHANGES_TYPE_ID = 'degree_changes' as const

/**
 * Registry plugin for `degree_changes`. Execution-only (no static
 * screenComponent).
 */
export class DegreeChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = DEGREE_CHANGES_TYPE_ID
  readonly executionComponent = DegreeChangesExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 1, degreesDrillId: '' }
  }
}
