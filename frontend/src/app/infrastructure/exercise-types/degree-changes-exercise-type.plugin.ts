import type { ExerciseTypePlugin } from '../../domain/exercise-type'

export const DEGREE_CHANGES_TYPE_ID = 'degree_changes' as const

/**
 * Registry plugin for `degree_changes`. Execution-only (no static
 * screenComponent) — the interactive `degree-changes-execution` is wired into
 * `practice-execution-page` directly.
 */
export class DegreeChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = DEGREE_CHANGES_TYPE_ID

  defaultPayload(): Record<string, unknown> {
    return { version: 1, degreesDrillId: '' }
  }
}
