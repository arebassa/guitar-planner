import type { ExerciseTypePlugin } from '../../domain/exercise-type'
import { LooperExecutionComponent } from './looper-execution.component'

export const LOOPER_TYPE_ID = 'looper' as const

export class LooperExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = LOOPER_TYPE_ID
  // Placeholder component for now (issue #395 is authoring-only) — the real
  // player ships in #397/#398, replacing LooperExecutionComponent's
  // contents in place. See that component's doc comment.
  readonly executionComponent = LooperExecutionComponent

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      mediaSource: { origin: 'uploaded', mediaKind: 'video', filePath: '' },
      segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
    }
  }
}
