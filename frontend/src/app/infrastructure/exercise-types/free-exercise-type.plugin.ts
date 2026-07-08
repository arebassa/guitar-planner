import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { FreeExecutionComponent } from './free-execution.component'

export const FREE_TYPE_ID = 'free' as const

export class FreeExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = FREE_TYPE_ID
  readonly executionComponent = FreeExecutionComponent

  defaultPayload(): Record<string, unknown> {
    return { version: 1 }
  }
}
