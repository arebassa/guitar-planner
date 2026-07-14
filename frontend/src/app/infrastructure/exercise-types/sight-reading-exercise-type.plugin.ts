import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { SightReadingExecutionComponent } from './sight-reading-execution.component'

export const SIGHT_READING_TYPE_ID = 'sight_reading' as const

/**
 * Registry plugin for `sight_reading`. Execution-only (no static
 * screenComponent).
 */
export class SightReadingExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = SIGHT_READING_TYPE_ID
  readonly executionComponent = SightReadingExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      scaleId: '',
      scaleFingerId: '',
      timeSignature: '4/4',
      barCount: 8,
      noteFigures: { half: false, quarter: true, eighth: true, sixteenth: false },
      includeRests: false,
      melodicContour: 'mixed',
      noteRanges: [],
      showPreparationScreen: true,
    }
  }
}
