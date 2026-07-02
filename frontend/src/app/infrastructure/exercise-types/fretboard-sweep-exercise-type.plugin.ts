import type { ExerciseTypePlugin } from '../../domain/exercise-type'

export const FRETBOARD_SWEEP_TYPE_ID = 'fretboard_sweep' as const

export class FretboardSweepExerciseTypePlugin implements ExerciseTypePlugin {
  readonly typeId = FRETBOARD_SWEEP_TYPE_ID

  defaultPayload(): Record<string, unknown> {
    return { version: 1, sweepDrillId: '' }
  }
}
