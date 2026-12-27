import type { ExerciseAnswer } from '../model/exercise-answer.js'
import { noteAt } from '../model/fretboard-zone.js'

/*
 * What was answered, counted per position (ADR-0083). No mastery is estimated:
 * a position is only flagged against the thresholds the caller states.
 */

export interface StatsThresholds {
  /** Fewer attempts than this say nothing about a position. */
  minSample: number
  minAccuracy: number
  /** A median response time above this is slow. */
  slowMs: number
}

export interface StatsScope {
  strings: number[]
  fretFrom: number
  fretTo: number
  note?: string
}

export type PositionStatus = 'unpractised' | 'insufficient' | 'difficulty' | 'ok'

interface Event {
  string: number
  fret: number
  note: string
  mode: string
  day: string
  at: Date
  outcome: ExerciseAnswer['outcome']
  /** Only for an answer that is about this position alone. */
  ms: number | null
}

/** A locate_all question is one presentation of each position it asked for. */
function positionEvents(answer: ExerciseAnswer): Event[] {
  const base = {
    mode: answer.mode,
    at: answer.answeredAt,
    day: answer.answeredAt.toISOString().slice(0, 10),
  }
  const event = (
    p: { string: number; fret: number },
    outcome: Event['outcome'],
    ms: number | null,
  ) => ({
    ...base,
    string: p.string,
    fret: p.fret,
    note: noteAt(p),
    outcome,
    ms,
  })
  if (!answer.positions) {
    const position = { string: answer.string!, fret: answer.fret! }
    return [event(position, answer.outcome, answer.responseTimeMs)]
  }
  const { hits, missed } = answer.positions
  // Left out of a confirmed answer is an error; of a question cut short, what cut it.
  const missedAs = answer.outcome === 'correct' ? 'wrong' : answer.outcome
  return [
    ...hits.map((p) => event(p, 'correct', null)),
    ...missed.map((p) => event(p, missedAs, null)),
  ]
}

const percentile = (sorted: number[], fraction: number): number | null => {
  if (sorted.length === 0) return null
  // Linear interpolation between the closest ranks.
  const rank = (sorted.length - 1) * fraction
  const low = Math.floor(rank)
  const high = Math.ceil(rank)
  return Math.round(sorted[low]! + (sorted[high]! - sorted[low]!) * (rank - low))
}

function summarise(events: Event[]) {
  const count = (outcome: Event['outcome']) => events.filter((e) => e.outcome === outcome).length
  const correct = count('correct')
  const wrong = count('wrong')
  const timeouts = count('timeout')
  const attempts = correct + wrong + timeouts
  const times = events
    .filter((e) => e.ms !== null && (e.outcome === 'correct' || e.outcome === 'wrong'))
    .map((e) => e.ms!)
    .sort((a, b) => a - b)
  return {
    presented: events.length,
    attempts,
    correct,
    wrong,
    timeouts,
    skipped: count('skipped'),
    interrupted: count('interrupted'),
    accuracy: attempts ? Math.round((correct / attempts) * 1000) / 1000 : null,
    timedSample: times.length,
    meanMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    medianMs: percentile(times, 0.5),
    p90Ms: percentile(times, 0.9),
    lastPractisedAt: events.length
      ? new Date(Math.max(...events.map((e) => e.at.getTime()))).toISOString()
      : null,
  }
}

function groupBy<K extends string | number>(events: Event[], key: (e: Event) => K) {
  const groups = new Map<K, Event[]>()
  for (const e of events) {
    const group = groups.get(key(e))
    if (group) group.push(e)
    else groups.set(key(e), [e])
  }
  return [...groups].sort(([a], [b]) => (a < b ? -1 : 1))
}

export function fretboardStats(
  answers: ExerciseAnswer[],
  scope: StatsScope,
  thresholds: StatsThresholds,
) {
  const inScope = (p: { string: number; fret: number }) =>
    scope.strings.includes(p.string) &&
    p.fret >= scope.fretFrom &&
    p.fret <= scope.fretTo &&
    (!scope.note || noteAt(p) === scope.note)
  const events = answers.flatMap(positionEvents).filter(inScope)
  const wrongPicks = answers.flatMap((a) => a.positions?.wrong ?? []).filter(inScope)

  const positions = scope.strings.flatMap((string) =>
    Array.from({ length: scope.fretTo - scope.fretFrom + 1 }, (_, i) => scope.fretFrom + i)
      .filter((fret) => inScope({ string, fret }))
      .map((fret) => {
        const own = events.filter((e) => e.string === string && e.fret === fret)
        const summary = summarise(own)
        const reasons: ('errors' | 'slow')[] = []
        if (summary.attempts >= thresholds.minSample) {
          if (summary.accuracy! < thresholds.minAccuracy) reasons.push('errors')
          if (summary.medianMs !== null && summary.medianMs > thresholds.slowMs) {
            reasons.push('slow')
          }
        }
        const status: PositionStatus =
          summary.attempts === 0
            ? 'unpractised'
            : summary.attempts < thresholds.minSample
              ? 'insufficient'
              : reasons.length
                ? 'difficulty'
                : 'ok'
        return {
          string,
          fret,
          note: noteAt({ string, fret }),
          ...summary,
          /** Times it was chosen when it was not an answer (locate_all). */
          falseSelections: wrongPicks.filter((p) => p.string === string && p.fret === fret).length,
          status,
          reasons,
        }
      }),
  )

  const breakdown = <K extends string | number>(name: string, key: (e: Event) => K) =>
    groupBy(events, key).map(([value, own]) => ({ [name]: value, ...summarise(own) }))
  const practised = positions.filter((p) => p.attempts > 0).length
  return {
    thresholds,
    total: summarise(events),
    coverage: { practised, total: positions.length },
    byString: breakdown('string', (e) => e.string),
    byFret: breakdown('fret', (e) => e.fret),
    byNote: breakdown('note', (e) => e.note),
    byMode: breakdown('mode', (e) => e.mode),
    byDay: breakdown('date', (e) => e.day),
    positions,
  }
}
