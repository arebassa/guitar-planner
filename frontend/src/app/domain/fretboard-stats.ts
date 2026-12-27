export interface FretboardStatsFilters {
  from?: string
  to?: string
  mode?: string
}

export interface AnswerSummary {
  presented: number
  attempts: number
  correct: number
  wrong: number
  timeouts: number
  skipped: number
  interrupted: number
  accuracy: number | null
  timedSample: number
  meanMs: number | null
  medianMs: number | null
  p90Ms: number | null
  lastPractisedAt: string | null
}

export interface PositionStats extends AnswerSummary {
  string: number
  fret: number
  note: string
  falseSelections: number
  status: 'unpractised' | 'insufficient' | 'difficulty' | 'ok'
  reasons: ('errors' | 'slow')[]
}

/** Each question judged once and whole (ADR-0083). */
export interface QuestionResults {
  presented: number
  evaluated: number
  correct: number
  partial: number
  incorrect: number
  skipped: number
  interrupted: number
  accuracy: number | null
  targets: number
  targetsFound: number
  targetsMissed: number
  targetRate: number | null
  falseSelections: number
}

export interface FretboardStats {
  scope: { fretTo: number }
  thresholds: { minSample: number; minAccuracy: number; slowMs: number }
  total: AnswerSummary
  questions: QuestionResults
  coverage: { practised: number; total: number }
  byString: (AnswerSummary & { string: number })[]
  byNote: (AnswerSummary & { note: string })[]
  byDay: (AnswerSummary & { date: string })[]
  positions: PositionStats[]
}
