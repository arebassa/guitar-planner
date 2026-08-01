import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { TriadChangesScreenRendererComponent } from '../exercises/triad-changes-screen-renderer.component'
import { TriadChangesPdfRendererComponent } from '../exercises/triad-changes-pdf-renderer.component'
import { TriadChangesExecutionComponent } from './triad-changes-execution.component'

export const TRIAD_CHANGES_TYPE_ID = 'triad_changes' as const

export class TriadChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = TRIAD_CHANGES_TYPE_ID
  readonly screenComponent = TriadChangesScreenRendererComponent
  readonly pdfComponent = TriadChangesPdfRendererComponent
  readonly executionComponent = TriadChangesExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 1, triadDrillId: '' }
  }
}
