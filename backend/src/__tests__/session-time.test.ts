import { describe, it, expect } from 'vitest'
import { sessionTime, type TimeEvent } from '../domain/services/session-time.service.js'

const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1, 10, 0, seconds))
const pause = (from: number, to: number | null): TimeEvent => ({
  type: 'manual_pause',
  startedAt: at(from),
  endedAt: to === null ? null : at(to),
  plannedSeconds: null,
})
const rest = (from: number, to: number | null, plannedSeconds: number | null = 30): TimeEvent => ({
  type: 'planned_rest',
  startedAt: at(from),
  endedAt: to === null ? null : at(to),
  plannedSeconds,
})

// Issue #552
describe('session time', () => {
  it('discounts a pause, closed or still open when the session ends', () => {
    expect(sessionTime(at(0), at(100), [pause(30, 70)]).effective).toBe(60)
    expect(sessionTime(at(0), at(100), [pause(30, null)])).toMatchObject({
      total: 100,
      pause: 70,
      effective: 30,
    })
  })

  it('counts what was actually rested, open or skipped', () => {
    expect(sessionTime(at(0), at(100), [rest(40, 80)])).toMatchObject({ rest: 40, effective: 60 })
    expect(sessionTime(at(0), at(100), [rest(90, null)])).toMatchObject({ rest: 10 })
  })

  it('never lets a rest left open swallow more than it was planned to last', () => {
    expect(sessionTime(at(0), at(600), [rest(10, null, 90)]).rest).toBe(90)
    // Rests recorded before the duration was stored always ran 30 seconds.
    expect(sessionTime(at(0), at(600), [rest(10, null, null)]).rest).toBe(30)
  })

  it('discounts overlapping time once, as pause', () => {
    // A 30 s rest paused at second 20 for 60 s, left open until the end.
    expect(sessionTime(at(0), at(200), [rest(10, null), pause(20, 80)])).toMatchObject({
      pause: 60,
      rest: 30,
      effective: 110,
    })
  })

  it('is empty for a session that never started', () => {
    expect(sessionTime(null, at(10), [])).toEqual({ total: 0, rest: 0, pause: 0, effective: 0 })
  })
})
