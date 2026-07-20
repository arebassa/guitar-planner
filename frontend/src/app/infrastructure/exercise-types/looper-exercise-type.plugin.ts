import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { LooperExecutionComponent } from './looper-execution.component'

export const LOOPER_TYPE_ID = 'looper' as const

export class LooperExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = LOOPER_TYPE_ID
  readonly executionComponent = LooperExecutionComponent

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
      segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
    }
  }
}
