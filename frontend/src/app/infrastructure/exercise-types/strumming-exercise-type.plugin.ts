import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { StrummingExecutionComponent } from './strumming-execution.component'

export const STRUMMING_TYPE_ID = 'strumming' as const

export class StrummingExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = STRUMMING_TYPE_ID
  readonly executionComponent = StrummingExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 2, strummingPatternId: '' }
  }
}
