import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { RepertoireExecutionComponent } from './repertoire-execution.component'

export const REPERTOIRE_TYPE_ID = 'repertoire' as const

export class RepertoireExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = REPERTOIRE_TYPE_ID
  readonly executionComponent = RepertoireExecutionComponent

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      title: '',
      artist: null,
      section: null,
      status: null,
      currentBpm: null,
      targetBpm: null,
    }
  }
}
