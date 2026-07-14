import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { ChordChangesScreenRendererComponent } from '../exercises/chord-changes-screen-renderer.component'
import { ChordChangesExecutionComponent } from './chord-changes-execution.component'

export const CHORD_CHANGES_TYPE_ID = 'chord_changes' as const

export class ChordChangesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = CHORD_CHANGES_TYPE_ID
  readonly screenComponent = ChordChangesScreenRendererComponent
  readonly executionComponent = ChordChangesExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      chords: [],
      sequenceType: 'sequential',
      generationMode: 'random',
      sequence: null,
      randomConstraints: null,
    }
  }
}
