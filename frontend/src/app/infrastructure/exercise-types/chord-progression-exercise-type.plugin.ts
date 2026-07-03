import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { ChordProgressionScreenRendererComponent } from '../exercises/chord-progression-screen-renderer.component'

export const CHORD_PROGRESSION_TYPE_ID = 'chord_progression' as const

export class ChordProgressionExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = CHORD_PROGRESSION_TYPE_ID
  readonly screenComponent = ChordProgressionScreenRendererComponent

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
