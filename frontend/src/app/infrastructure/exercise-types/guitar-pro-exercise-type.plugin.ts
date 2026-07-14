import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { GuitarProExecutionComponent } from './guitar-pro-execution.component'

export const GUITAR_PRO_TYPE_ID = 'guitar_pro' as const

export class GuitarProExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = GUITAR_PRO_TYPE_ID
  readonly executionComponent = GuitarProExecutionComponent
  readonly hasMaximizableContent = true

  defaultPayload(): Record<string, unknown> {
    return { version: 1, filePath: '', originalFilename: '', trackIndex: 0, artist: null }
  }
}
