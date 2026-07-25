import type { ExerciseTypePlugin } from '../../domain/exercise-type'

export const CAGED_TYPE_ID = 'caged' as const

/**
 * Registry plugin for `caged`. Form-only for now — execution component and
 * static screen/PDF renderer are deferred follow-up work (see ADR-0054).
 */
export class CagedExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = CAGED_TYPE_ID

  defaultPayload(): Record<string, unknown> {
    return {
      version: 1,
      chordId: '',
      selectedShapes: [],
      sequenceType: 'fixed',
      advanceMode: 'bpm',
      beatsPerShape: 4,
    }
  }
}
