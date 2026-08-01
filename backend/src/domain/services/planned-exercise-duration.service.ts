import { PLANNED_EXERCISE_DURATION_MODE } from '../model/planned-exercise-duration-mode.js'
import type { PlannedExerciseDurationMode } from '../model/planned-exercise-duration-mode.js'

/**
 * Enforces the (mode, seconds) invariant wherever a PlannedExercise is
 * created — Template-generated, Quick Practice, or any future bulk/JSON
 * import (ADR-0067). `timed` requires a positive duration; `indefinite`
 * requires exactly zero. Never trust a caller to have gotten this right.
 */
export function validatePlannedExerciseDuration(
  mode: PlannedExerciseDurationMode,
  seconds: number,
): void {
  if (mode === PLANNED_EXERCISE_DURATION_MODE.TIMED && seconds <= 0) {
    throw Object.assign(
      new Error('plannedDurationSeconds must be greater than 0 when plannedDurationMode is timed'),
      { status: 400 },
    )
  }
  if (mode === PLANNED_EXERCISE_DURATION_MODE.INDEFINITE && seconds !== 0) {
    throw Object.assign(
      new Error('plannedDurationSeconds must be exactly 0 when plannedDurationMode is indefinite'),
      { status: 400 },
    )
  }
}
