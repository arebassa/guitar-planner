import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { SpiderwalkExecutionComponent } from './spiderwalk-execution.component'

export const SPIDERWALK_TYPE_ID = 'spiderwalk' as const

export class SpiderwalkExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = SPIDERWALK_TYPE_ID
  readonly executionComponent = SpiderwalkExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 1, spiderwalkDrillId: '' }
  }
}
