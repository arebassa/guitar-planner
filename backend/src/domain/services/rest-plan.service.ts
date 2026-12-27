/** Which rest, if any, follows an exercise (ADR-0084). */
export interface RestSettings {
  restBetweenExercises: boolean
  restDurationSeconds: number
  longRestEveryNExercises: number | null
  longRestDurationSeconds: number | null
}

export function restAfter(
  settings: RestSettings | null | undefined,
  performed: number,
  pending: number,
): number | null {
  if (!settings?.restBetweenExercises || pending === 0) return null
  const { longRestEveryNExercises: every, longRestDurationSeconds: long } = settings
  const seconds = every && long && performed % every === 0 ? long : settings.restDurationSeconds
  return seconds > 0 ? seconds : null
}
