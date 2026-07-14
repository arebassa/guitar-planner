import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { ScalesScreenRendererComponent } from '../exercises/scales-screen-renderer.component'
import { ScalesPdfRendererComponent } from '../exercises/scales-pdf-renderer.component'
import { ScalesExecutionComponent } from '../exercises/scales-execution.component'

export const SCALES_TYPE_ID = 'scales' as const

export class ScalesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = SCALES_TYPE_ID
  readonly screenComponent = ScalesScreenRendererComponent
  readonly pdfComponent = ScalesPdfRendererComponent
  readonly executionComponent = ScalesExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      scaleId: '',
      scaleFingerId: null,
      displayMode: 'note',
      direction: 'both',
    }
  }
}
