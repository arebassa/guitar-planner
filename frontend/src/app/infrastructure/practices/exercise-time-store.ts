/** The running exercise's active time, kept so that a reload does not lose it (ADR-0084). */
export interface SavedExerciseTime {
  exerciseId: string
  milliseconds: number
  /** The player had ended it: only the rating was left. */
  finished: boolean
}

const key = (practiceId: string) => `gp.exercise-time.${practiceId}`

export function saveExerciseTime(practiceId: string, saved: SavedExerciseTime): void {
  try {
    localStorage.setItem(key(practiceId), JSON.stringify(saved))
  } catch {
    // Storage may be full or disabled: the session goes on without recovery.
  }
}

export function loadExerciseTime(practiceId: string): SavedExerciseTime | null {
  try {
    return JSON.parse(localStorage.getItem(key(practiceId)) ?? 'null') as SavedExerciseTime | null
  } catch {
    return null
  }
}

export function clearExerciseTime(practiceId: string): void {
  try {
    localStorage.removeItem(key(practiceId))
  } catch {
    // Nothing to do.
  }
}
