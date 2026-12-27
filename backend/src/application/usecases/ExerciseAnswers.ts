import {
  ANSWER_MODES,
  ANSWER_OUTCOMES,
  type AnsweredPositions,
  type NewExerciseAnswer,
} from '../../domain/model/exercise-answer.js'
import type { ExecutionRepository } from '../../domain/ports/execution.repository.js'
import type {
  AnswerQuery,
  ExerciseAnswerRepository,
} from '../../domain/ports/exercise-answer.repository.js'

const fail = (status: number, message: string): never => {
  throw Object.assign(new Error(message), { status })
}

const whole = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max
/** Absent is the same as null: clients of the first version do not send it. */
const optional = (value: unknown, min: number, max: number) =>
  value === undefined || value === null || whole(value, min, max)
const isPosition = (value: unknown) => {
  const p = (value ?? {}) as Record<string, unknown>
  return whole(p['string'], 1, 6) && whole(p['fret'], 0, 22)
}
const isAnswered = (value: unknown) =>
  ['hits', 'wrong', 'missed'].every((key) => {
    const list = (value as Record<string, unknown> | null)?.[key]
    return Array.isArray(list) && list.length <= 138 && list.every(isPosition)
  })
const answered = ({ hits, wrong, missed }: AnsweredPositions): AnsweredPositions => {
  const clean = (list: AnsweredPositions['hits']) =>
    list.map(({ string, fret }) => ({ string, fret }))
  return { hits: clean(hits), wrong: clean(wrong), missed: clean(missed) }
}
const optionalMs = (value: unknown) => value === null || whole(value, 0, 86_400_000)

function parse(input: unknown): NewExerciseAnswer {
  const a = (input ?? {}) as Record<string, unknown>
  const valid =
    typeof a['id'] === 'string' &&
    a['id'].length >= 8 &&
    a['id'].length <= 64 &&
    ANSWER_MODES.some((m) => m === a['mode']) &&
    ANSWER_OUTCOMES.some((o) => o === a['outcome']) &&
    whole(a['questionNumber'], 1, 100_000) &&
    (a['mode'] === 'locate_all'
      ? a['string'] === null && a['fret'] === null && isAnswered(a['positions'])
      : whole(a['string'], 1, 6) && whole(a['fret'], 0, 22)) &&
    typeof a['expectedNote'] === 'string' &&
    (a['answerNote'] === null || typeof a['answerNote'] === 'string') &&
    optional(a['answerString'], 1, 6) &&
    optional(a['answerFret'], 0, 22) &&
    optionalMs(a['responseTimeMs']) &&
    optionalMs(a['limitMs'])
  if (!valid) fail(422, 'Invalid answer')
  const fields = a as unknown as NewExerciseAnswer
  const { id, mode, questionNumber, string, fret, expectedNote, answerNote, outcome } = fields
  const { responseTimeMs, limitMs } = fields
  return {
    id,
    mode,
    questionNumber,
    string,
    fret,
    expectedNote,
    answerNote,
    answerString: fields.answerString ?? null,
    answerFret: fields.answerFret ?? null,
    outcome,
    positions: mode === 'locate_all' ? answered(fields.positions!) : null,
    responseTimeMs,
    limitMs,
  }
}

/** Saved as the exercise runs, so what was answered survives a skip or a closed tab. */
export class RecordAnswers {
  constructor(
    private readonly practices: ExecutionRepository,
    private readonly answers: ExerciseAnswerRepository,
  ) {}

  async execute(practiceId: string, pexId: string, input: unknown): Promise<void> {
    if (!Array.isArray(input) || input.length === 0 || input.length > 500) {
      fail(422, 'answers must be a list of 1 to 500 items')
    }
    const answers = (input as unknown[]).map(parse)
    const practice = await this.practices.findById(practiceId)
    if (!practice) fail(404, `Practice not found: ${practiceId}`)
    // The last answers may arrive just after the Practice was completed.
    if (practice!.state !== 'in_progress' && practice!.state !== 'completed') {
      fail(409, 'Practice has not been started')
    }
    if (!practice!.plannedExercises.some((p) => p.id === pexId)) {
      fail(404, `PlannedExercise not found: ${pexId}`)
    }
    await this.answers.add(pexId, answers)
  }
}

export interface AnswerFilters {
  practiceId?: string
  exerciseId?: string
  from?: string
  to?: string
  page?: string | number
  pageSize?: string | number
}

export class ListAnswers {
  constructor(private readonly repo: ExerciseAnswerRepository) {}

  async execute(filters: AnswerFilters) {
    const page = Number(filters.page ?? 1)
    const pageSize = Number(filters.pageSize ?? 100)
    if (!whole(page, 1, 100_000) || !whole(pageSize, 1, 500)) {
      fail(422, 'page must be 1 or more and pageSize between 1 and 500')
    }
    const day = (value: string | undefined, offsetDays: number): Date | undefined => {
      if (value === undefined) return undefined
      const date = new Date(`${value}T00:00:00.000Z`)
      if (Number.isNaN(date.getTime())) fail(422, 'from and to must be YYYY-MM-DD')
      date.setUTCDate(date.getUTCDate() + offsetDays)
      return date
    }
    const query: AnswerQuery = {
      practiceId: filters.practiceId,
      exerciseId: filters.exerciseId,
      from: day(filters.from, 0),
      to: day(filters.to, 1),
      page,
      pageSize,
    }
    return { page, pageSize, ...(await this.repo.find(query)) }
  }
}
