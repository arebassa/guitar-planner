/** `interrupted`: the exercise ended with the question open; it is not an error. */
export const ANSWER_OUTCOMES = ['correct', 'wrong', 'timeout', 'skipped', 'interrupted'] as const
export type AnswerOutcome = (typeof ANSWER_OUTCOMES)[number]

export const ANSWER_MODES = ['recognition', 'location'] as const
export type AnswerMode = (typeof ANSWER_MODES)[number]

export interface NewExerciseAnswer {
  id: string
  mode: AnswerMode
  questionNumber: number
  string: number
  fret: number
  expectedNote: string
  answerNote: string | null
  /** The position chosen, in the modes answered on the neck. */
  answerString: number | null
  answerFret: number | null
  outcome: AnswerOutcome
  /** Time the question was on screen, pauses excluded; null when there was no answer. */
  responseTimeMs: number | null
  limitMs: number | null
}

export interface ExerciseAnswer extends NewExerciseAnswer {
  answeredAt: Date
  practiceId: string
  plannedExerciseId: string
  exerciseId: string | null
  variationId: string | null
}
