export const SUCCESS_CRITERION_SCOPE = {
  EXERCISE: 'exercise',
  VARIATION: 'variation',
} as const

export type SuccessCriterionScope =
  (typeof SUCCESS_CRITERION_SCOPE)[keyof typeof SUCCESS_CRITERION_SCOPE]
