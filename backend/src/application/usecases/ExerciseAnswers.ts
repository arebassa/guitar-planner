import {
  ANSWER_MODES,
  ANSWER_OUTCOMES,
  type AnsweredPositions,
  type ExerciseAnswer,
  type NewExerciseAnswer,
} from '../../domain/model/exercise-answer.js'
import { CHROMATIC_NOTES } from '../../domain/model/fretboard-drill.entity.js'
import { fretboardStats } from '../../domain/services/fretboard-stats.service.js'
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

/** A `YYYY-MM-DD` day in UTC, moved by some days. */
function day(value: string | undefined, offsetDays: number): Date | undefined {
  if (value === undefined) return undefined
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) fail(422, 'from and to must be YYYY-MM-DD')
  date.setUTCDate(date.getUTCDate() + offsetDays)
  return date
}

export class ListAnswers {
  constructor(private readonly repo: ExerciseAnswerRepository) {}

  async execute(filters: AnswerFilters) {
    const page = Number(filters.page ?? 1)
    const pageSize = Number(filters.pageSize ?? 100)
    if (!whole(page, 1, 100_000) || !whole(pageSize, 1, 500)) {
      fail(422, 'page must be 1 or more and pageSize between 1 and 500')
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

export interface StatsFilters {
  exerciseId?: string
  from?: string
  to?: string
  mode?: string
  /** Comma separated, e.g. "3,4". */
  strings?: string
  fretFrom?: string | number
  fretTo?: string | number
  note?: string
  minSample?: string | number
  minAccuracy?: string | number
  slowMs?: string | number
}

/** Every fret an answer touches: a locate_all question keeps them in its lists only. */
const fretsOf = ({ fret, answerFret, positions }: ExerciseAnswer): number[] => [
  fret ?? 0,
  answerFret ?? 0,
  ...(positions
    ? [...positions.hits, ...positions.missed, ...positions.wrong].map((p) => p.fret)
    : []),
]

export class GetFretboardStats {
  constructor(private readonly repo: ExerciseAnswerRepository) {}

  async execute(filters: StatsFilters) {
    const number = (value: unknown, fallback: number, min: number, max: number, name: string) => {
      const parsed = value === undefined || value === '' ? fallback : Number(value)
      if (!(parsed >= min && parsed <= max)) fail(422, `${name} must be between ${min} and ${max}`)
      return parsed
    }
    const { mode, note } = filters
    if (mode && !ANSWER_MODES.some((m) => m === mode)) {
      fail(422, `mode must be one of: ${ANSWER_MODES.join(', ')}`)
    }
    if (note && !CHROMATIC_NOTES.some((n) => n === note))
      fail(422, 'note must be a sharp note name, e.g. F#')
    const strings = filters.strings ? filters.strings.split(',').map(Number) : [1, 2, 3, 4, 5, 6]
    if (strings.some((s) => !whole(s, 1, 6))) fail(422, 'strings must be numbers from 1 to 6')

    const answers = await this.repo.findAll({
      exerciseId: filters.exerciseId || undefined,
      from: day(filters.from || undefined, 0),
      to: day(filters.to || undefined, 1),
    })
    const matching = mode ? answers.filter((a) => a.mode === mode) : answers
    // Frets above the 12th only count as ground to cover when asked for or practised.
    const highest = Math.max(12, ...matching.flatMap(fretsOf))
    const fretFrom = number(filters.fretFrom, 0, 0, 22, 'fretFrom')
    const scope = {
      strings: [...new Set(strings)].sort((a, b) => a - b),
      fretFrom,
      fretTo: number(filters.fretTo, highest, fretFrom, 22, 'fretTo'),
      note: note || undefined,
    }
    const thresholds = {
      minSample: number(filters.minSample, 5, 1, 1000, 'minSample'),
      minAccuracy: number(filters.minAccuracy, 0.8, 0, 1, 'minAccuracy'),
      slowMs: number(filters.slowMs, 4000, 1, 600_000, 'slowMs'),
    }
    return { scope, ...fretboardStats(matching, scope, thresholds) }
  }
}
