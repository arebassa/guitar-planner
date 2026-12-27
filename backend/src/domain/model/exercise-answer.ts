/** `interrupted`: the exercise ended with the question open; it is not an error. */
export const ANSWER_OUTCOMES = ['correct', 'wrong', 'timeout', 'skipped', 'interrupted'] as const
export type AnswerOutcome = (typeof ANSWER_OUTCOMES)[number]

export const ANSWER_MODES = ['recognition', 'location', 'locate_all'] as const
export type AnswerMode = (typeof ANSWER_MODES)[number]

export interface AnsweredPositions {
  hits: { string: number; fret: number }[]
  wrong: { string: number; fret: number }[]
  missed: { string: number; fret: number }[]
}

export interface NewExerciseAnswer {
  id: string
  mode: AnswerMode
  questionNumber: number
  /** Null in locate_all, which asks about several positions: see `positions`. */
  string: number | null
  fret: number | null
  expectedNote: string
  answerNote: string | null
  /** The position chosen, in the modes answered on the neck. */
  answerString: number | null
  answerFret: number | null
  outcome: AnswerOutcome
  /** locate_all only: what was found, chosen wrongly and left out. */
  positions: AnsweredPositions | null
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
