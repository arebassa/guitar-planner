import type { ExerciseAnswer, NewExerciseAnswer } from '../model/exercise-answer.js'

export interface AnswerQuery {
  practiceId?: string
  exerciseId?: string
  from?: Date
  /** Exclusive. */
  to?: Date
  page: number
  pageSize: number
}

export interface ExerciseAnswerRepository {
  /** Answers whose id is already stored are left as they were. */
  add(plannedExerciseId: string, answers: NewExerciseAnswer[]): Promise<void>
  /** Every answer that matches, for statistics. */
  findAll(query: Omit<AnswerQuery, 'page' | 'pageSize'>): Promise<ExerciseAnswer[]>
  /** Oldest first. */
  find(query: AnswerQuery): Promise<{ total: number; items: ExerciseAnswer[] }>
}
