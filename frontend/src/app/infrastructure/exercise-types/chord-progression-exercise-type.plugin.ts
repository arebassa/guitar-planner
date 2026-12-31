import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { ChordProgressionScreenRendererComponent } from '../exercises/chord-progression-screen-renderer.component'
import { ChordProgressionExecutionComponent } from './chord-progression-execution.component'

export const CHORD_PROGRESSION_TYPE_ID = 'chord_progression' as const

export class ChordProgressionExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = CHORD_PROGRESSION_TYPE_ID
  readonly screenComponent = ChordProgressionScreenRendererComponent
  readonly pdfComponent = ChordProgressionScreenRendererComponent
  readonly executionComponent = ChordProgressionExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      mode: 'minor',
      degrees: [],
      strummingPatternRef: null,
      generationMode: 'fixed',
      randomConstraints: null,
    }
  }
}
