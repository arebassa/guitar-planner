import { vi } from 'vitest'
import { CountdownTimerService } from './countdown-timer.service'

describe('CountdownTimerService', () => {
  let timer: CountdownTimerService
  let ticks: number[]
  let completed: number

  const start = (seconds: number) =>
    timer.start(
      seconds,
      (remaining) => ticks.push(remaining),
      () => completed++,
    )

  beforeEach(() => {
    vi.useFakeTimers()
    timer = new CountdownTimerService()
    ticks = []
    completed = 0
  })

  afterEach(() => vi.useRealTimers())

  it('reports 0 and completes once when time runs out, leaving no timer', () => {
    start(3)
    vi.advanceTimersByTime(10_000)

    expect(ticks).toEqual([3, 2, 1, 0])
    expect(completed).toBe(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('lets onComplete start the next countdown', () => {
    timer.start(
      1,
      () => undefined,
      () => start(2),
    )
    vi.advanceTimersByTime(1000)

    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(2000)
    expect(completed).toBe(1)
  })

  it('does not run while paused and continues where it was', () => {
    start(3)
    vi.advanceTimersByTime(1000)
    timer.pause()
    vi.advanceTimersByTime(10_000)
    expect(completed).toBe(0)

    timer.resume()
    vi.advanceTimersByTime(2000)
    expect(completed).toBe(1)
  })

  it('leaves no timer after stop() or destruction', () => {
    start(3)
    timer.stop()
    expect(vi.getTimerCount()).toBe(0)

    start(3)
    timer.ngOnDestroy()
    expect(vi.getTimerCount()).toBe(0)
  })
})
