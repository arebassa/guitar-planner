import { EXERCISE_TYPE } from '../../../domain/model/exercise-type.js'
import type { ExerciseTypePlugin } from '../../../domain/ports/exercise-type.port.js'

const DISPLAY_MODES = ['empty', 'note', 'interval', 'finger'] as const
const DIRECTIONS = ['ascending', 'descending', 'both'] as const

export class ScalesExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = EXERCISE_TYPE.SCALES

  validatePayload(payload: unknown): void {
    const p = payload as Record<string, unknown>
    if (!p || typeof p !== 'object') {
      throw Object.assign(new Error('scales payload must be an object'), { status: 422 })
    }
    if (!p['scaleId'] || typeof p['scaleId'] !== 'string') {
      throw Object.assign(new Error('scaleId is required'), { status: 422 })
    }
    if (p['scaleFingerId'] !== null && typeof p['scaleFingerId'] !== 'string') {
      throw Object.assign(new Error('scaleFingerId must be a string or null'), { status: 422 })
    }
    if (!(DISPLAY_MODES as readonly string[]).includes(p['displayMode'] as string)) {
      throw Object.assign(new Error(`Invalid displayMode: ${p['displayMode']}`), { status: 422 })
    }
    if (!(DIRECTIONS as readonly string[]).includes(p['direction'] as string)) {
      throw Object.assign(new Error(`Invalid direction: ${p['direction']}`), { status: 422 })
    }
  }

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
