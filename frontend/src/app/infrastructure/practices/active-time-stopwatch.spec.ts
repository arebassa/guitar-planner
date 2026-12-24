import { vi } from 'vitest'
import { ActiveTimeStopwatch } from './active-time-stopwatch'

describe('ActiveTimeStopwatch', () => {
  let stopwatch: ActiveTimeStopwatch

  beforeEach(() => {
    vi.useFakeTimers()
    stopwatch = new ActiveTimeStopwatch()
  })

  afterEach(() => vi.useRealTimers())

  const wait = (seconds: number): void => {
    vi.advanceTimersByTime(seconds * 1000)
  }

  it('is null for an exercise that was never started', () => {
    expect(stopwatch.seconds('a')).toBeNull()
  })

  it('counts only the time between start and stop, excluding pauses', () => {
    stopwatch.start('a')
    wait(240)
    stopwatch.setPaused(true)
    wait(180)
    stopwatch.setPaused(false)
    wait(480)
    stopwatch.stop()
    wait(60)

    expect(stopwatch.seconds('a')).toBe(720)
  })

  it('ignores pause changes after stopping', () => {
    stopwatch.start('a')
    wait(10)
    stopwatch.stop()
    stopwatch.setPaused(false)
    wait(10)

    expect(stopwatch.seconds('a')).toBe(10)
  })

  it('does not report one exercise time for another, and restarts from zero', () => {
    stopwatch.start('a')
    wait(10)
    expect(stopwatch.seconds('b')).toBeNull()

    stopwatch.start('b')
    wait(3)
    expect(stopwatch.seconds('b')).toBe(3)
  })
})
