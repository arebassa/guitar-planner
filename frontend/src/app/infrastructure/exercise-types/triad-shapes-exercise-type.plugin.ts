import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { TriadShapesScreenRendererComponent } from '../exercises/triad-shapes-screen-renderer.component'
import { TriadShapesPdfRendererComponent } from '../exercises/triad-shapes-pdf-renderer.component'
import { TriadShapesExecutionComponent } from './triad-shapes-execution.component'

export const TRIAD_SHAPES_TYPE_ID = 'triad_shapes' as const

export class TriadShapesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = TRIAD_SHAPES_TYPE_ID
  readonly screenComponent = TriadShapesScreenRendererComponent
  readonly pdfComponent = TriadShapesPdfRendererComponent
  readonly executionComponent = TriadShapesExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 1, triadShapeDrillId: '' }
  }
}
