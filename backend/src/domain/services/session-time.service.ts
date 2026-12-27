/*
 * How a session's time splits into practice, rest and pause (ADR-0084).
 */

/** Rests recorded before their planned duration was stored always ran this long. */
const LEGACY_REST_SECONDS = 30

export interface TimeEvent {
  type: string
  startedAt: Date
  endedAt: Date | null
  plannedSeconds: number | null
}

type Span = [number, number]

const isPause = (e: TimeEvent) => e.type === 'manual_pause'

/** Sorted, non-overlapping. */
function union(spans: Span[]): Span[] {
  const merged: Span[] = []
  for (const [from, to] of spans.filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1)
    if (last && from <= last[1]) last[1] = Math.max(last[1], to)
    else merged.push([from, to])
  }
  return merged
}

const length = (spans: Span[]) => spans.reduce((total, [from, to]) => total + to - from, 0)

/** Time of `span` that falls inside `spans`. */
const overlap = ([from, to]: Span, spans: Span[]) =>
  spans.reduce((total, [a, b]) => total + Math.max(0, Math.min(to, b) - Math.max(from, a)), 0)

/** When a rest left open was over: what was planned, plus any pause while it ran. */
export function restEnd(event: TimeEvent, pauses: TimeEvent[], now: Date): Date {
  const from = event.startedAt.getTime()
  let to = from + (event.plannedSeconds ?? LEGACY_REST_SECONDS) * 1000
  for (const pause of pauses) {
    const a = pause.startedAt.getTime()
    const b = pause.endedAt?.getTime() ?? now.getTime()
    if (b > from && a < to) to += b - Math.max(a, from)
  }
  return new Date(Math.min(to, now.getTime()))
}

/** The rest still running, if any, with what is left of it (frozen while paused). */
export function activeRest(events: TimeEvent[], now: Date) {
  const open = events
    .filter((e) => e.type === 'planned_rest' && !e.endedAt)
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0]
  if (!open) return null
  const total = open.plannedSeconds ?? LEGACY_REST_SECONDS
  const from = open.startedAt.getTime()
  let rested = now.getTime() - from
  for (const e of events) {
    if (e.type !== 'manual_pause') continue
    const b = e.endedAt?.getTime() ?? now.getTime()
    rested -= Math.max(0, b - Math.max(from, e.startedAt.getTime()))
  }
  const remaining = Math.ceil(total - rested / 1000)
  return remaining > 0 ? { totalSeconds: total, remainingSeconds: remaining } : null
}

/** `end` is when the session finished, or now while it is still going on. */
export function sessionTime(startedAt: Date | null, end: Date, events: TimeEvent[]) {
  if (!startedAt) return { total: 0, rest: 0, pause: 0, effective: 0 }
  const start = startedAt.getTime()
  const finish = Math.max(start, end.getTime())
  const clip = (from: number, to: number): Span => [Math.max(from, start), Math.min(to, finish)]

  const pauses = union(
    events.filter(isPause).map((e) => clip(e.startedAt.getTime(), e.endedAt?.getTime() ?? finish)),
  )
  const rests = union(
    events
      .filter((e) => e.type === 'planned_rest')
      .map((e) =>
        clip(
          e.startedAt.getTime(),
          (e.endedAt ?? restEnd(e, events.filter(isPause), new Date(finish))).getTime(),
        ),
      ),
  )

  const seconds = (ms: number) => Math.floor(ms / 1000)
  const total = seconds(finish - start)
  const pause = seconds(length(pauses))
  const rest = seconds(length(rests) - rests.reduce((sum, r) => sum + overlap(r, pauses), 0))
  return { total, pause, rest, effective: Math.max(0, total - pause - rest) }
}
