import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { FretboardSweepExecutionComponent } from './fretboard-sweep-execution.component'

export const FRETBOARD_SWEEP_TYPE_ID = 'fretboard_sweep' as const

export class FretboardSweepExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = FRETBOARD_SWEEP_TYPE_ID
  readonly executionComponent = FretboardSweepExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 1, sweepDrillId: '' }
  }
}
